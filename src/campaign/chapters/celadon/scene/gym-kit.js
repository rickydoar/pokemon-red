import * as THREE from 'three';
import { toon, QUALITY } from '../../../../hd/shared.js';
import { Kit, FX, rgb, mix, mul, curve, archPts, roundRect, sag } from '../../../../hd/town/kit.js';
import { surfaceArray } from '../../../../hd/town/tex.js';
import { Flora, floraDepth } from '../../../../hd/rooms/civic/flora.js';
import { getAtlas, TILE, tileUV } from '../../../../hd/nature/atlas.js';
import { makeRock } from '../../../../hd/nature/rocks.js';
import { clamp, lerp } from '../../../../core.js';

// Shared materials, palette and small builders for the Celadon Gym.

export const Q = QUALITY.k;
export const cnt = (n, min = 1) => Math.max(min, Math.round(n * Q));
export const seg = (n, min = 5) => Math.max(min, Math.round(n * clamp(Q, 0.6, 1.2)));
export const TAU = Math.PI * 2, HP = Math.PI / 2;
export const V = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z);
export const gl = (hex) => { const c = rgb(hex); return `vec3(${c[0].toFixed(3)},${c[1].toFixed(3)},${c[2].toFixed(3)})`; };
export { Kit, rgb, mix, mul, curve, archPts, roundRect, sag, TILE };

export const C = {
  iron: 0x2f6a58, ironDark: 0x234a44, ivory: 0xf4ecd8, cream: 0xe8dcc0, gold: 0xeab04a,
  brick: 0xc07a5c, stone: 0xcfc4ae, stoneDark: 0xa59c8c, stoneCool: 0xa8aaa6, moss: 0x6f9a3c,
  wood: 0x9a6440, woodDark: 0x6a4230, woodLight: 0xc8945e, red: 0xd04a34, bamboo: 0x9cb04a, bambooDry: 0xd8c08a,
  terra: 0xd27a4e, soil: 0x6e4a34, glow: 0xffc070, bark: 0x7a5a4a,
};
// The eight petals of the Rainbow Badge.
export const RAINBOW = [0xf0505a, 0xff9a3a, 0xffd83a, 0x7ccf4a, 0x3cc8b4, 0x4a9af0, 0x8a6ae8, 0xf07ac0];
export const BLOOMS = {
  rose: [0xf04868, 0xff7a90, 0xffc0c8], blush: [0xff8ab0, 0xffb8cc, 0xfff0f0], sun: [0xffc83a, 0xffe680, 0xff9a40],
  violet: [0xa884f0, 0xc8a8ff, 0xff9ad0], sky: [0x6a9cf8, 0xa8c8ff, 0xffffff], white: [0xfffaf0, 0xfff0c8, 0xffd0dc],
};

// Surface effects in the Kit's fx channel.
export const S = { ...FX, gold: 7, moss: 8, lamp: 9, jewel: 10, water: 11, enamel: 12, soft: 13, hedge: 14, step: 15 };

export const GU = { uWon: { value: 0 }, uBurst: { value: 0 } };

/** Light falling through the glazing bars of the unseen roof. */
export const ROOF_GLSL = /* glsl */`
uniform float uWon; uniform float uBurst;
float gRoof(vec3 w){
  vec2 p = w.xz + uSunDir.xz * ((8. - w.y) / max(uSunDir.y, .3));
  p = mat2(.94,.34,-.34,.94) * p;
  vec2 g = abs(fract(p / vec2(3.6, 6.)) - .5) * vec2(3.6, 6.);
  float bar = 1. - smoothstep(.06, .32, min(g.x, g.y));
  float fine = 1. - smoothstep(.02, .14, abs(fract(p.x / 1.2) - .5) * 1.2);
  float cloud = smoothstep(.35, .7, texture2D(uNoise, w.xz * .018 + uTime * .004).r);
  float inside = 1. - smoothstep(14.5, 15.5, max(abs(w.x), abs(w.z) - 7.));
  return 1. - inside * (bar * .3 + fine * .1 + cloud * .12);
}
vec3 gHue(float h){ return clamp(abs(mod(h * 6. + vec3(0., 4., 2.), 6.) - 3.) - 1., 0., 1.); }
`;

let surf;
export function surfMat() {
  return (surf ||= toon({
    vertexColors: true, key: 'celgym-surf', soft: 0.18, ramp: 0.02, amb: 1.1, rim: 0.1, shade: 0xf0f0ff,
    uniforms: { uSurf: { value: surfaceArray() }, ...GU },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: `vS = aS; vT = uv;
      if (aS.y > 0.) { float ph = aS.w * 6.283 + position.x * .9 + position.z * .7;
        transformed.x += aS.y * (sin(uTime * 1.6 + ph) * .7 + sin(uTime * 3.1 + ph * 1.7) * .3);
        transformed.z += aS.y * .7 * sin(uTime * 1.3 + ph * 1.3); }`,
    fhead: `uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT; ${ROOF_GLSL}`,
    frag: /* glsl */`
      float fx = floor(vS.z + .5);
      vec3 gN = transformDirectionByInverseViewMatrix(normalize(vNormal), viewMatrix);
      vec3 alb = diffuseColor.rgb;
      vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
      float macro = texture2D(uNoise, vHdW.xz * .05 + vHdW.y * .03).r;
      if (fx != 7. && fx != 9. && fx != 10. && fx != 3.) diffuseColor.rgb *= tx * (.93 + macro * .14);
      if (fx == 8. || fx == 15.) {
        vec4 n = texture2D(uNoise, vHdW.xz * .35 + vHdW.y * .21);
        float amt = fx == 8. ? .0 : .28;
        float m = smoothstep(.52 + amt, .6 + amt, n.r * .6 + n.g * .25 + gN.y * .28 - (fx == 15. ? vS.w * .3 : 0.));
        vec3 moss = mix(${gl(0x4f7f34)}, ${gl(0x93b444)}, n.a);
        diffuseColor.rgb = mix(diffuseColor.rgb, moss * (.75 + .4 * tx.g), m * .85);
        if (fx == 8.) diffuseColor.rgb *= mix(.62, 1., smoothstep(-.2, .25, vHdW.y));
      } else if (fx == 14.) {
        float n = texture2D(uNoise, vHdW.xz * .9 + vHdW.y * .7).b;
        diffuseColor.rgb *= .75 + .5 * n;
      }`,
    outc: /* glsl */`
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      float nv = max(dot(Nw, Vw), 0.), fr = 1. - nv;
      outgoingLight -= reflectedLight.directDiffuse * (1. - gRoof(vHdW));
      if (fx == 1. || fx == 12.) {
        float s = pow(max(dot(Nw, normalize(Vw + uSunDir)), 0.), 30.);
        outgoingLight += (alb * .6 + .35) * smoothstep(.3, .6, s) * (fx == 1. ? .5 : .3) * hdShadow + (alb * .5 + .3) * fr * fr * .3;
      } else if (fx == 7.) {
        vec3 R = reflect(-Vw, Nw);
        float band = R.y + (macro - .5) * .6;
        vec3 g = mix(alb * vec3(.62, .42, .28), alb * vec3(1.05, .95, .8), smoothstep(-.5, .1, band));
        g = mix(g, mix(alb, vec3(1., .93, .7), .55) * 1.3, smoothstep(.35, .7, band) * .8) * mix(.65, 1.08, hdLit);
        float s = pow(max(dot(Nw, normalize(Vw + uSunDir)), 0.), 24.);
        outgoingLight = mix(outgoingLight, g + vec3(1.3, 1.05, .6) * smoothstep(.35, .6, s) * .7 * hdShadow + alb * fr * fr * .25, .85);
      } else if (fx == 3.) {
        outgoingLight = alb * (1.3 + 1.2 * nv * nv) * (.95 + .05 * sin(uTime * 6. + vHdW.x * 2.));
      } else if (fx == 5.) {
        outgoingLight += alb * uSunCol * .14 * hdShadow;
      } else if (fx == 9.) {
        outgoingLight = alb * 1.35 + outgoingLight * .3;
      } else if (fx == 10.) {
        // stained glass and badge jewels: a travelling shimmer that flares when the badge is won
        float w = .5 + .5 * sin(uTime * (1.2 + uBurst * 4.) - vS.w * 6.283);
        float k = .95 + .15 * w + uWon * (.25 + .35 * w) + uBurst * (.6 + .8 * w);
        outgoingLight = alb * k * (.8 + .35 * nv) + vec3(1., .95, .85) * smoothstep(.92, 1., w) * .25 * (.4 + uWon);
      } else if (fx == 11.) {
        vec2 p = vHdW.xz;
        float a = texture2D(uNoise, p * .5 + vec2(uTime * .04, uTime * .03)).b, b = texture2D(uNoise, p * .63 - vec2(uTime * .03, -.04)).b;
        float caus = smoothstep(.6, .95, 1. - min(a, b) * 1.6);
        outgoingLight = mix(alb * (.7 + .4 * hdLit) + caus * vec3(.3, .45, .45), uSkyHorizon, pow(fr, 3.) * .5);
      } else if (fx == 13.) {
        outgoingLight = max(outgoingLight, alb * .62) + alb * .08;
      }`,
  }));
}

export function kitMesh(K, { cast = true, receive = true, name = 'gym-solid', reflect = true } = {}) {
  if (!K.n) return null;
  const m = new THREE.Mesh(K.geometry(), surfMat());
  m.castShadow = cast; m.receiveShadow = receive; m.name = name; m.matrixAutoUpdate = false;
  if (!reflect) m.userData.noReflect = true;
  K.release();
  return m;
}

// ---------- foliage ----------
// Palettes 0..8 match the civic Flora so its builders keep working.
const PALS = {
  custom: [0, 0, 0, 0],
  green: [0x1d5a55, 0x2f7a48, 0x5c9a36, 0xa9c94a],
  cool: [0x1f5c5c, 0x2c7a52, 0x4f9440, 0x93c552],
  warm: [0x2a5e48, 0x457f3c, 0x7aa636, 0xc2cf52],
  blossom: [0xa86aa8, 0xe58cb6, 0xf8b4cc, 0xffe6ec],
  fern: [0x1a5a48, 0x2f8046, 0x5aa444, 0xa8d45a],
  autumn: [0x7a3440, 0xc0582e, 0xe88a30, 0xffc860],
  maple: [0x6a2a48, 0xa83a3a, 0xd85a34, 0xf8a050],
  ginkgo: [0x8a5a30, 0xc88a28, 0xe8b830, 0xffe27a],
  hedge: [0x17484a, 0x22683f, 0x3f8a38, 0x86b848],
  pine: [0x163f48, 0x1f5e4c, 0x357f4c, 0x6aa85a],
  lime: [0x3f7a30, 0x86b02c, 0xc4d83a, 0xf4f07a],
  wisteria: [0x5a4aa8, 0x8a6ad8, 0xb49af4, 0xe4d8ff],
  bamboo: [0x2a6a40, 0x4f9440, 0x86bc48, 0xc8e070],
  cloud: [0xa8a8d8, 0xd8d4f0, 0xf6f0f8, 0xffffff],
};
const PAL_ID = {}, PAL_ARR = [];
Object.entries(PALS).forEach(([k, p], i) => { PAL_ID[k] = i; for (const h of p) PAL_ARR.push(new THREE.Color(h)); });

let leafM;
function leafMat() {
  return (leafM ||= toon({
    map: getAtlas(), side: THREE.DoubleSide, alphaTest: 0.5, alphaToCoverage: Q >= 1, keepNormal: true, key: 'celgym-leaf',
    uniforms: { uFlora: { value: PAL_ARR }, ...GU },
    vhead: `attribute vec4 aQ; attribute vec4 aD; attribute vec3 aC; varying vec4 vD; varying vec3 vC; varying vec3 vN;`,
    vert: `vec3 R = vec3(viewMatrix[0][0], viewMatrix[1][0], viewMatrix[2][0]);
      vec3 Up = vec3(viewMatrix[0][1], viewMatrix[1][1], viewMatrix[2][1]);
      float ph = aQ.z * 40.;
      float fl = sin(uTime * 1.9 + ph) * .05;
      vec2 q = mat2(cos(fl), sin(fl), -sin(fl), cos(fl)) * aQ.xy;
      vec3 off = R * q.x + Up * q.y;
      float s = position.x * .8 + position.z * .6;
      vec3 sw = vec3(sin(uTime * 1.2 + s) + .35 * sin(uTime * 2.7 + ph), .3 * sin(uTime * 1.7 + ph), .7 * cos(uTime * 1.0 + s * 1.3)) * aQ.w;
      transformed = position + off + sw;
      float ol = length(off); vN = normalize(normal + off / max(ol, 1e-4) * aD.w * step(1e-5, ol));
      vD = aD; vC = aC;`,
    fhead: `uniform vec3 uFlora[${PAL_ARR.length}]; varying vec4 vD; varying vec3 vC; varying vec3 vN; ${ROOF_GLSL}`,
    frag: `
      vec4 tx = diffuseColor;
      vec3 N = normalize(vN);
      float nl = dot(N, uSunDir);
      int pi = int(vD.z + .5) * 4;
      float leafv = tx.r - .55;
      float g = clamp(nl * .42 + .5 + vD.y + leafv * .45 + (tx.g - .5) * .06, 0., 1.2) * mix(.5, 1., vD.x);
      vec3 c0, c1, c2, c3;
      if (pi == 0) { c2 = vC; c0 = c2 * vec3(.55, .52, .8); c1 = c2 * vec3(.8, .78, .95); c3 = min(c2 * vec3(1.12, 1.08, 1.) + .03, vec3(1.)); }
      else { c0 = uFlora[pi]; c1 = uFlora[pi + 1]; c2 = uFlora[pi + 2]; c3 = uFlora[pi + 3]; }
      vec3 alb = mix(c0, c1, smoothstep(.12, .42, g));
      alb = mix(alb, c2, smoothstep(.36, .66, g));
      alb = mix(alb, c3, smoothstep(.66, 1.08, g));
      if (pi == 16) alb = mix(alb, vec3(.8, .2, .38), tx.b * .35);
      if (pi == 0) alb = mix(alb, vec3(1., .6, .08), tx.b * .85);
      if (pi == 48 || pi == 56) alb = mix(alb, vec3(1., .95, 1.), tx.b * .6);
      diffuseColor.rgb = alb;`,
    fnorm: 'normal = normalize((viewMatrix * vec4(N, 0.)).xyz);',
    outc: `
      vec3 Vd = normalize(cameraPosition - vHdW);
      float sh = mix(1., hdShadow, .6) * gRoof(vHdW);
      float lit = smoothstep(.34, .74, g) * sh;
      vec3 amb = hdAmbient(N);
      vec3 shadeC = mix(c0, c1, smoothstep(.05, .6, g + leafv * .2));
      if (pi == 16) shadeC = mix(shadeC, vec3(.7, .18, .35), tx.b * .3) * 1.3;
      if (pi == 0 || pi == 48 || pi == 44 || pi == 56) shadeC *= 1.25;
      vec3 col = mix(shadeC * amb * vec3(1.1, 1.2, 1.3) * mix(.8, 1.1, vD.x), alb * (amb * .7 + uSunCol * 1.15), lit);
      col += alb * uSunCol * .1 * smoothstep(.2, .6, g) * sh;
      float fr = 1. - max(dot(N, Vd), 0.);
      col += alb * uSunCol * smoothstep(.6, 1., fr) * smoothstep(-.1, .6, nl) * .2 * sh;
      outgoingLight = col;`,
  }));
}

const _p = V(), _n = V();
/** The civic foliage builder with more palettes and a few garden plants. */
export class Leaves extends Flora {
  use(pal) { if (typeof pal === 'number') { this.pal = 0; this.col = rgb(pal); } else { this.pal = this.swap || (PAL_ID[pal] ?? 1); this.col = [1, 1, 1]; } return this; }
  clump(x, y, z, rx, ry, rz, o = {}) {
    if (o.pal !== 'cloud' && o.pal !== 'wisteria') return super.clump(x, y, z, rx, ry, rz, o);
    this.swap = PAL_ID[o.pal]; super.clump(x, y, z, rx, ry, rz, { ...o, pal: 'blossom' }); this.swap = 0;
  }
  rnd(a, b) { return a + (b - a) * this.R(); }
  /** Camera-facing card at a world point. */
  card(x, y, z, nx, ny, nz, size, tile, ao = 1, bias = 0, sw = 0.015, bend = 0.5) {
    this.cardW(_p.set(x, y, z), _n.set(nx, ny, nz).normalize(), size, tile, { ph: this.R(), sw, ao, bias, bend });
  }
  /** A cluster of small blossoms at a world point. */
  bloom(x, y, z, nx, ny, nz, size, col, sw = 0.02) { this.use(col).card(x, y, z, nx, ny + 0.5, nz, size, TILE.bloom2, 1, 0.25, sw, 0.2); }
  /** Fixed quad in world space from centre and two half axes. */
  quadW(c, a, b, n, tile, ao = 1, bias = 0, sw = 0.01) {
    const base = this.count, ph = this.R();
    for (const [u, v] of [[-1, -1], [1, -1], [1, 1], [-1, 1]]) this.v(_p.copy(c).addScaledVector(a, u).addScaledVector(b, v), n, tileUV(tile, u * 0.5 + 0.5, v * 0.5 + 0.5), 0, 0, ph, sw, ao, bias, 0);
    this.i.push(base, base + 1, base + 2, base, base + 2, base + 3);
  }
  /** Hanging raceme of wisteria. */
  raceme(x, y, z, len, pal = 'wisteria') {
    const n = Math.max(3, Math.round(len * 9));
    this.use(pal);
    for (let i = 0; i < n; i++) {
      const t = i / n;
      this.card(x + Math.sin(i * 2.4) * 0.04, y - t * len, z + Math.cos(i * 2.4) * 0.04, Math.sin(i * 2.4) * 0.5, 0.6, 0.8, lerp(0.34, 0.14, t), i % 2 ? TILE.bloom : TILE.bloomDense, 1, 0.1 + t * 0.3, 0.01 + t * 0.04, 0.3);
    }
  }
  /** Clipped cloud pad of a niwaki. */
  pad(x, y, z, r, pal = 'pine') {
    const n = cnt(16 + r * 30, 10), cs = clamp(r * 0.6, 0.25, 0.55);
    this.use(pal);
    for (let i = 0; i < n; i++) {
      const t = (i + 0.5) / n, a = i * 2.4, d = Math.sqrt(t), h = Math.sqrt(1 - d * d);
      const cx = Math.cos(a), cz = Math.sin(a);
      this.card(x + cx * d * r * 0.85, y + h * r * 0.32, z + cz * d * r * 0.85, cx * d, h + 0.3, cz * d, cs * this.rnd(0.85, 1.2), i % 3 ? TILE.leaf : TILE.leafDense, 0.75 + h * 0.25, 0.05 + h * 0.1, 0.015, 0.5);
    }
  }
  mesh(cast = true, name = 'gym-leaves') {
    const g = this.build(); if (!g) return null;
    const m = new THREE.Mesh(g, leafMat()); m.castShadow = cast; m.receiveShadow = true; m.customDepthMaterial = floraDepth(); m.name = name; m.matrixAutoUpdate = false;
    return m;
  }
}

/** Everything the builders write into. */
export function workshop(seed = 11) {
  const K = new Kit(seed), W = new Kit(seed + 1), F = new Kit(seed + 2), L = new Leaves(K, seed + 3);
  const plants = [];
  return {
    K, // shadow-casting solids
    W, // shell and other solids that cast no shadow
    F, // flat ground dressing: no shadow, no reflection
    L,
    plants,
    plant(kind, x, y, z, s = 1, variant, tint) { plants.push({ kind, x, y, z, s, r: K.R() * TAU, variant, tint }); },
    R: K.R, rnd: (a, b) => a + (b - a) * K.R(),
  };
}

// ---------- material shorthands ----------
export const iron = (K, c = C.iron) => K.mat(c, 'plain', S.enamel);
export const gold = (K, c = C.gold) => K.mat(c, 'plain', S.gold);
export const stoneM = (K, c = C.stone, l = 'stone') => K.mat(c, l);
export const wood = (K, c = C.wood) => K.mat(c, 'wood');
export const jewel = (K, c, ph = 0) => { K.mat(c, 'plain', S.jewel); K.phase = ph; return K; };

// ---------- geometry helpers ----------
export function slab(K, pts, y0, y1, o = {}) { K.push(0, 0, 0, 0, -HP); K.extrude(pts.map(([x, z]) => [x, -z]), y0, y1, o); K.pop(); }
export function disc(K, x, y, z, r, d = 0.05, n = 20, b = 0.015) { K.push(x, y, z, 0, HP); K.cyl(0, 0, 0, r, r, d, n, { b }); K.pop(); }
export function hring(K, x, y, z, R, r, n = 20, rs = 5) { K.push(x, y, z, 0, HP); K.torus(0, 0, 0, R, r, n, rs); K.pop(); }
/** Flat annulus on the ground. */
export function annulus(K, x, y, z, r0, r1, n = 32, a0 = 0, arc = TAU) { K.lathe(x, y, z, [[r1, 0], [r0, 0]], n, { a0, arc }); }

/** Points along an arc in the XY plane. */
export const arc = (cx, cy, z, rx, ry, a0 = 0, a1 = Math.PI, n = 12) => Array.from({ length: n + 1 }, (_, i) => { const a = lerp(a0, a1, i / n); return [cx + Math.cos(a) * rx, cy + Math.sin(a) * ry, z]; });

/** A wrought-iron scroll curling in the XY plane. */
export function scroll(K, x, y, z, r, dir = 1, a0 = 0, t = 0.025) {
  const pts = [];
  for (let i = 0; i <= 12; i++) { const k = i / 12, a = a0 + dir * k * 7.5, rr = r * (1 - k * 0.8); pts.push([x + Math.cos(a) * rr, y + Math.sin(a) * rr, z]); }
  K.tube(pts, t, 4);
}

const rocks = [];
/** Chiselled garden stone standing on y. */
export function rock(K, x, y, z, r, { sy = 1, sx = 1, col = C.stoneCool, fx = S.moss, idx, ry } = {}) {
  const v = idx ?? [1, 2, 0, 3][(K.R() * 4) | 0], g = (rocks[v] ||= makeRock(v, Q < 0.6 ? 1 : 0).wood);
  K.mat(K.vary(col, 0.07), 'stone', fx); K.us = 0.6;
  const s = r / 0.55;
  K.push(x, y - 0.06 * s, z, ry ?? K.R() * TAU, 0, 0, [s * sx, s * sy, s]);
  const P = g.attributes.position.array, N = g.attributes.normal.array, A = g.attributes.aW.array, I = g.index.array, base = K.n;
  for (let i = 0, n = P.length / 3; i < n; i++) {
    const i3 = i * 3, k = (0.62 + 0.38 * A[i * 4 + 1]) * (1 + A[i * 4] * 0.14) * (0.9 + 0.16 * N[i3 + 1]);
    K.v(P[i3], P[i3 + 1], P[i3 + 2], N[i3], N[i3 + 1], N[i3 + 2], P[i3] + P[i3 + 1] * 0.7, P[i3 + 2] + P[i3 + 1] * 0.6, k);
  }
  for (let i = 0; i < I.length; i += 3) K.tri(base + I[i], base + I[i + 1], base + I[i + 2]);
  K.pop();
}

/** Flat irregular stepping stone. */
export function steppingStone(K, x, z, rx, rz, ry = 0, h = 0.07, y = 0) {
  K.mat(K.vary(K.pick([0xcfc6b4, 0xc4bcae, 0xd8ccb4, 0xbdb8b0]), 0.06), 'stone', S.step);
  K.push(x, y, z, ry);
  const n = 11, ph = K.R() * 6, jit = Array.from({ length: n }, (_, i) => 1 + 0.1 * Math.sin(i * 1.3 + ph) + K.rnd(-0.07, 0.07));
  const sp = (v) => Math.sign(v) * Math.pow(Math.abs(v), 0.8);
  const ring = (k, yy, up, sh, edge) => {
    const b = K.n; K.phase = edge;
    for (let i = 0; i < n; i++) { const a = (i / n) * TAU, c = Math.cos(a), s = Math.sin(a), px = sp(c) * rx * jit[i] * k, pz = sp(s) * rz * jit[i] * k; K.v(px, yy, pz, c * (1 - up), up, s * (1 - up), px, pz, sh); }
    return b;
  };
  const r0 = ring(1.06, -0.04, 0.1, 0.55, 0), r1 = ring(1.0, h * 0.6, 0.4, 0.85, 0), r2 = ring(0.9, h, 0.95, 1.05, 0.5), r3 = ring(0.6, h + 0.012, 1, 1.05, 1);
  const c = K.v(0, h + 0.015, 0, 0, 1, 0, 0, 0, 1.02);
  for (const [a, b] of [[r0, r1], [r1, r2], [r2, r3]]) for (let i = 0; i < n; i++) { const j = (i + 1) % n; K.quad(a + i, a + j, b + j, b + i); }
  for (let i = 0; i < n; i++) K.otri(r3 + i, r3 + ((i + 1) % n), c);
  K.phase = 0; K.pop();
}

// ---------- flowers built from geometry ----------
const _a = V(), _b = V(), _d = V();
function frame(d) { _d.set(d[0], d[1], d[2]).normalize(); _a.set(0.31, 0.9, 0.2); if (Math.abs(_d.y) > 0.95) _a.set(1, 0, 0); _a.cross(_d).normalize(); _b.crossVectors(_d, _a); }

/** Cupped rose: rings of petals around a tight heart. */
export function rose(K, x, y, z, r, col, d = [0, 1, 0.4]) {
  frame(d);
  K.mat(col, 'plain', S.leaf);
  const P = (a, rr, h, k, tilt = 0.6) => {
    const c = Math.cos(a), s = Math.sin(a), ux = _a.x * c + _b.x * s, uy = _a.y * c + _b.y * s, uz = _a.z * c + _b.z * s;
    return K.v(x + ux * rr * r + _d.x * h * r, y + uy * rr * r + _d.y * h * r, z + uz * rr * r + _d.z * h * r, _d.x + ux * tilt, _d.y + uy * tilt + 0.3, _d.z + uz * tilt, 0, 0, k);
  };
  const rot = K.R() * 6, base = K.vary(col, 0.06);
  const layers = Q < 0.6 ? [[5, 1, 0.25, 0.1]] : [[5, 1, 0.2, 0.05], [4, 0.68, 0.5, 0.2]];
  layers.forEach(([n, rr, h, h0], l) => {
    K.c = l ? mix(base, 0xffffff, 0.12) : base;
    const st = TAU / n;
    for (let i = 0; i < n; i++) {
      const a = rot + i * st + l * 0.7, o = P(a, rr * 0.15, h0 - 0.1, 0.55);
      const p1 = P(a - st * 0.62, rr * 0.7, h * 0.7, 0.9), p2 = P(a - st * 0.3, rr, h, 1.1), p3 = P(a + st * 0.3, rr, h, 1.1), p4 = P(a + st * 0.62, rr * 0.7, h * 0.7, 0.9);
      K.otri(o, p1, p2); K.otri(o, p2, p3); K.otri(o, p3, p4);
    }
  });
  K.c = mul(base, 0.8);
  const t = P(0, 0, 0.62, 0.7), ring = [0, 1, 2, 3, 4].map((i) => P(rot + i * 1.2566, 0.34, 0.4, 1.05, 1));
  for (let i = 0; i < 5; i++) K.otri(t, ring[i], ring[(i + 1) % 5]);
}

/** Simple open blossom, cheaper than the town flower. */
export function blossom(K, x, y, z, r, col, d = [0, 1, 0.3], petals = 5, heart = 0xffc83a) {
  frame(d);
  K.mat(K.vary(col, 0.07), 'plain', S.leaf);
  const P = (a, rr, h, k) => { const c = Math.cos(a) * rr, s = Math.sin(a) * rr, ux = _a.x * c + _b.x * s, uy = _a.y * c + _b.y * s, uz = _a.z * c + _b.z * s; return K.v(x + ux + _d.x * h, y + uy + _d.y * h, z + uz + _d.z * h, _d.x + (ux / r) * 0.4, _d.y + 0.5, _d.z + (uz / r) * 0.4, 0, 0, k); };
  const c = P(0, 0, 0, 0.7), rot = K.R() * 6, st = TAU / petals;
  for (let i = 0; i < petals; i++) {
    const a = rot + i * st, l = P(a - st * 0.45, r * 0.72, r * 0.25, 1), t = P(a, r * 1.05, r * 0.32, 1.1), q = P(a + st * 0.45, r * 0.72, r * 0.25, 1);
    K.otri(c, l, t); K.otri(c, t, q);
  }
  K.col(heart);
  const m = P(0, 0, r * 0.3, 1.1), ring = [0, 1, 2, 3].map((i) => P(i * HP, r * 0.3, r * 0.1, 0.9));
  for (let i = 0; i < 4; i++) K.otri(m, ring[i], ring[(i + 1) % 4]);
}

/** One curved petal or leaf, visible from both sides. */
export function petal(K, x, y, z, a, len, wid, rise, curl, c0, c1, { fx = S.leaf, nv = 3, cup = 0.3 } = {}) {
  const c = Math.cos(a), s = Math.sin(a);
  K.mat(c0, 'plain', fx);
  K.grid(2, nv, (u, v) => {
    const w = (u - 0.5) * wid * Math.sin(Math.PI * Math.min(0.97, v * 0.92 + 0.07)), f = len * v;
    return [x + c * f - s * w, y + len * (rise * v + curl * v * v) + Math.abs(w) * cup, z + s * f + c * w, 0.8 + v * 0.25];
  }, { two: true, col: (u, v) => mix(c0, c1, v) });
}

export function lotus(K, x, y, z, r, tip = 0xff6aa0) {
  for (let l = 0; l < 2; l++) {
    const n = 8 - l * 2;
    for (let i = 0; i < n; i++) petal(K, x, y, z, (i / n) * TAU + l * 0.4, r * (1 - l * 0.35), r * 0.55, l ? 0.9 : 0.1, l ? 0.5 : 0.4, 0xfff6f0, tip);
  }
  K.mat(0xffc040, 'plain', S.lamp); K.ball(x, y + r * 0.25, z, r * 0.2, r * 0.16, r * 0.2, 6, 4);
}

export function lilyPad(K, x, y, z, r) {
  K.mat(K.vary(0x4f9e50, 0.14), 'plain', S.leaf);
  const a0 = K.rnd(0, 6), c = K.c;
  K.grid(12, 2, (u, v) => { const a = a0 + u * 5.75, rr = r * (0.04 + v * 0.96); return [x + Math.cos(a) * rr, y + v * v * 0.03, z + Math.sin(a) * rr, 0.8 + v * 0.3]; }, { n: () => [0, 1, 0], col: (u, v, i) => mul(i % 2 ? c : mix(c, 0xa8d060, 0.25), 1) });
}

/** Iris clump: sword leaves and a few blooms. */
export function iris(K, x, y, z, s = 1, col = 0x7a5ae0) {
  const n = cnt(7, 4);
  for (let i = 0; i < n; i++) petal(K, x + K.rnd(-0.1, 0.1), y, z + K.rnd(-0.1, 0.1), i * 2.4, K.rnd(0.2, 0.35) * s, 0.1 * s, 3.2, -1.0, 0x2f6a40, 0x7ab04a, { cup: 0.1 });
  for (let i = 0; i < 3; i++) {
    const a = i * 2.1 + K.R(), px = x + Math.cos(a) * 0.15 * s, pz = z + Math.sin(a) * 0.15 * s, h = K.rnd(0.7, 0.95) * s;
    K.mat(0x4a8a40); K.rod([x, y, z], [px, y + h, pz], 0.015, 0.012, 3, { top: false });
    for (let k = 0; k < 3; k++) {
      petal(K, px, y + h, pz, a + k * 2.09, 0.17 * s, 0.16 * s, 0.5, -1.0, 0xffe070, col, { nv: 2 });
      petal(K, px, y + h, pz, a + k * 2.09 + 1, 0.07 * s, 0.1 * s, 2.2, -0.4, col, mix(col, 0xffffff, 0.4), { nv: 2 });
    }
  }
}

/** The Rainbow Badge: eight petals around a pale heart, in the XY plane facing +Z. */
export function rainbowBadge(K, x, y, z, r, { depth = 0.12, rim = true } = {}) {
  K.push(x, y, z);
  const d = depth * Math.max(0.5, r);
  for (let i = 0; i < 8; i++) {
    K.push(0, 0, 0, 0, 0, -(i / 8) * TAU);
    const out = [], inn = [];
    for (let k = 0; k <= 10; k++) { const t = k / 10, w = Math.sin(Math.PI * Math.pow(t, 0.8)) * 0.27; out.push([w * r, (0.18 + t * 0.82) * r]); inn.push([w * r * 0.78, (0.26 + t * 0.68) * r]); }
    const shape = (h) => [...h, ...h.slice(1, -1).reverse().map(([a, b]) => [-a, b])];
    if (rim) { gold(K); K.extrude(shape(out), -d * 0.5, d * 0.4, { b: d * 0.25 }); }
    jewel(K, RAINBOW[i], i / 8);
    K.extrude(shape(rim ? inn : out), 0, d * 0.75, { b: d * 0.3, back: false });
    K.pop();
  }
  gold(K); disc(K, 0, 0, 0, r * 0.32, d * 0.9, 20, d * 0.2);
  jewel(K, 0xfff4d8, 0.5); K.ball(0, 0, d * 0.9, r * 0.23, r * 0.23, d * 0.6, 14, 8);
  K.pop(); K.phase = 0;
}

// ---------- garden furniture ----------
/** Kasuga stone lantern standing at (x, y, z). Returns the light position. */
export function toro(K, x, y, z, s = 1) {
  K.push(x, y, z, 0.3, 0, 0, s);
  const st = (c = C.stone) => K.mat(c, 'stone', S.moss);
  st(C.stoneDark); K.lathe(0, -0.1, 0, [[0.42, 0, 0.7], [0.42, 0.22], [0.3, 0.32], [0.16, 0.4]], 6, { crease: 0.5 });
  st(); K.lathe(0, 0.3, 0, [[0.15, 0, 0.8], [0.12, 0.35], [0.17, 0.42], [0.12, 0.5], [0.15, 0.8]], 10);
  st(); K.lathe(0, 1.08, 0, [[0.15, 0], [0.38, 0.14], [0.38, 0.24], [0, 0.24]], 6);
  K.mat(C.glow, 'plain', S.glow); K.cyl(0, 1.32, 0, 0.2, 0.2, 0.34, 6, { top: false });
  st(C.stoneDark); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.box(Math.cos(a) * 0.23, 1.49, Math.sin(a) * 0.23, 0.07, 0.36, 0.07, { b: 0 }); }
  st(); K.lathe(0, 1.64, 0, [[0, 0.04], [0.55, 0.02], [0.58, 0.1], [0.32, 0.2], [0.12, 0.4], [0, 0.42]], 6, { crease: 0.5 });
  for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.ball(Math.cos(a) * 0.55, 1.75, Math.sin(a) * 0.55, 0.06, 0.06, 0.06, 5, 3); }
  K.lathe(0, 2.03, 0, [[0.1, 0], [0.13, 0.08], [0.08, 0.16], [0, 0.26]], 8);
  K.pop();
  return [x, y + 1.5 * s, z];
}

/** Low snow-viewing lantern on three legs. */
export function yukimi(K, x, y, z, s = 1) {
  K.push(x, y, z, 0.5, 0, 0, s);
  const st = (c = C.stone) => K.mat(c, 'stone', S.moss);
  st(C.stoneDark);
  for (let i = 0; i < 3; i++) { const a = i * 2.09, c = Math.cos(a), q = Math.sin(a); K.tube(curve([[c * 0.45, -0.3, q * 0.45], [c * 0.42, 0.2, q * 0.42], [c * 0.2, 0.5, q * 0.2]], 5), 0.08, 6); }
  st(); K.lathe(0, 0.45, 0, [[0.2, 0], [0.36, 0.1], [0.36, 0.18], [0, 0.18]], 6);
  K.mat(C.glow, 'plain', S.glow); K.cyl(0, 0.63, 0, 0.2, 0.2, 0.3, 6, { top: false });
  st(C.stoneDark); for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; K.box(Math.cos(a) * 0.23, 0.78, Math.sin(a) * 0.23, 0.07, 0.3, 0.07, { b: 0 }); }
  st(); K.lathe(0, 0.9, 0, [[0, 0.05], [0.8, 0], [0.82, 0.08], [0.4, 0.24], [0.12, 0.38], [0, 0.4]], 6, { crease: 0.5 });
  K.lathe(0, 1.27, 0, [[0.1, 0], [0.13, 0.08], [0, 0.24]], 8);
  K.pop();
  return [x, y + 0.8 * s, z];
}

export function chochin(K, x, y, z, s = 1, col = 0xffb060) {
  K.mat(col, 'plain', S.lamp); K.ball(x, y, z, 0.2 * s, 0.26 * s, 0.2 * s, 10, 7, { ao: 0.1 });
  K.mat(0x3a2c34); K.cyl(x, y + 0.22 * s, z, 0.11 * s, 0.1 * s, 0.07 * s, 8, { b: 0 }); K.cyl(x, y - 0.29 * s, z, 0.1 * s, 0.11 * s, 0.07 * s, 8, { b: 0, bottom: true });
}

/** A stand of bamboo. */
export function bamboo(G, x, y, z, n = 6, h = 4, spread = 0.5) {
  const { K, L } = G;
  for (let i = 0; i < n; i++) {
    const a = i * 2.4, d = spread * Math.sqrt((i + 0.5) / n), bx = x + Math.cos(a) * d, bz = z + Math.sin(a) * d;
    const H = h * K.rnd(0.7, 1.1), lx = Math.cos(a) * 0.35, lz = Math.sin(a) * 0.35, r = K.rnd(0.045, 0.065);
    const at = (t) => [bx + lx * t * t, y + H * t, bz + lz * t * t];
    K.mat(K.vary(C.bamboo, 0.1), 'plain', S.enamel);
    K.tube([0, 0.25, 0.5, 0.75, 1].map(at), (t) => r * (1 - t * 0.5), 6, { k: (t) => 0.7 + t * 0.4 });
    if (Q >= 0.6) { K.mat(0xd8e0a0); for (let t = 0.1; t < 0.9; t += 0.45 / H) { const p = at(t); K.cyl(p[0], p[1], p[2], r * (1.2 - t * 0.55), r * (1.2 - t * 0.55), 0.03, 6, { b: 0, top: false }); } }
    L.use('bamboo');
    for (let k = 0; k < cnt(7, 4); k++) {
      const t = 0.5 + (k / 7) * 0.5 * (7 / cnt(7, 4)), p = at(Math.min(1, t)), b = k * 2.4 + i;
      L.frond(p[0], p[1], p[2], b, 0.9, 0.32, 0.3, 1.3, { tile: TILE.fern, sw: 0.06, segs: 3, bias: 0.1 });
    }
  }
}

/** Cloud-pruned niwaki pine. */
export function niwaki(G, x, y, z, s = 1, lean = 0) {
  const { K, L } = G, c = Math.cos(lean), q = Math.sin(lean);
  const P = (f, h, o = 0) => [x + (c * f - q * o) * s, y + h * s, z + (q * f + c * o) * s];
  K.mat(C.bark, 'wood');
  K.tube(curve([P(0, -0.1), P(0.25, 0.6), P(-0.1, 1.2, 0.1), P(0.3, 1.9), P(0.4, 2.5)], 10), (t) => (0.2 - t * 0.14) * s, 8, { k: (t) => 0.7 + t * 0.3 });
  const pads = [[1.2, 1.1, 0.3, 0.75, 0.9], [-0.8, 1.5, -0.2, 0.7, 1.2], [0.3, 1.8, 0.9, 0.6, 1.5], [1.0, 2.2, -0.5, 0.6, 1.9], [0.4, 2.75, 0, 0.75, 2.4]];
  for (const [f, h, o, r, h0] of pads) {
    K.mat(C.bark, 'wood');
    K.tube(curve([P(0.1, h0), P(f * 0.6, h0 + 0.05, o * 0.6), P(f, h, o)], 5), (t) => (0.08 - t * 0.05) * s, 5);
    const p = P(f, h, o);
    K.mat(0x2a5a44, 'leaf', S.hedge); K.ball(p[0], p[1] + 0.05 * s, p[2], r * s * 0.8, r * s * 0.3, r * s * 0.8, 8, 4, { ao: 0.4 });
    L.pad(p[0], p[1], p[2], r * s);
  }
}

/** Flowering shrub with a solid heart. */
export function shrub(G, x, y, z, r, blooms, { pal = 'green', roses = false, n = 6, sy = 0.8 } = {}) {
  const { K, L } = G;
  K.mat(0x2c5e40, 'leaf', S.hedge); K.ball(x, y + r * sy * 0.5, z, r * 0.75, r * sy * 0.7, r * 0.75, 8, 5, { ao: 0.5 });
  L.clump(x, y + r * sy * 0.55, z, r, r * sy, r, { pal, minY: -0.4, size: clamp(r * 0.7, 0.25, 0.55), flowers: blooms && !roses ? blooms : undefined, nf: n + 3, fs: clamp(r * 0.6, 0.25, 0.42) });
  if (blooms && roses) for (let i = 0; i < cnt(n, 3); i++) {
    const a = i * 2.4 + K.R(), el = K.rnd(0.2, 1.3), dx = Math.cos(a) * Math.cos(el), dz = Math.sin(a) * Math.cos(el), dy = Math.sin(el);
    rose(K, x + dx * r * 1.02, y + r * sy * 0.55 + dy * r * sy * 1.05, z + dz * r * 1.02, 0.13, blooms[i % blooms.length], [dx, dy + 0.4, dz]);
  }
}

/** Terracotta or glazed pot with a plant. */
export function pot(G, x, y, z, s = 1, kind = 'flower', blooms = BLOOMS.rose, col = C.terra) {
  const { K, L } = G;
  K.mat(col, 'clay', col === C.terra ? 0 : S.enamel);
  K.lathe(x, y, z, [[0.2 * s, 0, 0.7], [0.3 * s, 0.4 * s], [0.35 * s, 0.41 * s], [0.36 * s, 0.52 * s, 1.1], [0.3 * s, 0.53 * s], [0.29 * s, 0.46 * s, 0.6]], 12);
  K.mat(C.soil, 'soil'); K.lathe(x, y + 0.47 * s, z, [[0.3 * s, 0], [0, 0.02]], 10);
  const t = y + 0.47 * s;
  if (kind === 'fern') L.fern(x, t, z, 0.8 * s);
  else if (kind === 'leaf') L.broadleaf(x, t, z, 0.85 * s);
  else if (kind === 'ball') { wood(K); K.cyl(x, t, z, 0.04 * s, 0.035 * s, 0.7 * s, 6); shrub(G, x, t + 0.55 * s, z, 0.38 * s, null, { pal: 'hedge', sy: 1 }); }
  else shrub(G, x, t - 0.05, z, 0.4 * s, blooms, { roses: kind === 'rose', n: 6 });
}
