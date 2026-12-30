import * as THREE from 'three';
import { toon, shader, QUALITY } from '../../../../hd/shared.js';
import { surfaceArray } from '../../../../hd/town/tex.js';
import { F as CF } from '../../../../hd/rooms/cozy/mat.js';
import { floraMat } from '../../../../hd/rooms/civic/flora.js';
import { rng, clamp } from '../../../../core.js';

// Surfaces, baked light and effects of the Pokémon Mansion.

// 0..17 match the cozy interior kit, so its furniture drops straight in.
export const F = { ...CF, eye: 20, doorA: 21, doorB: 22, ember: 23, marble: 24, panel: 25, soft: 26, char: 27, paintA: 28, paintB: 29, flicker: 30, scorch: 31, stripe: 32, hazard: 33, damask: 34, moss: 35, grate: 36, holo: 37, void: 38, key: 39 };

// `a` shutters stand open while the eyes glow dimly, `b` shutters while they blaze.
export const DOOR_COL = { a: 0x2f8cff, b: 0xff5a1e };
export const SHUTTER_H = 2.8;

// ---------------------------------------------------------------- baked light
const RANGE = 5;

/** Coloured light, occlusion and sunlight pools baked into two plan-view textures. */
export class Bake {
  constructor(box, sunDir, s = 0.4) {
    this.x0 = box[0]; this.z0 = box[1]; this.w = box[2] - box[0]; this.d = box[3] - box[1]; this.s = s;
    this.nx = Math.ceil(this.w / s); this.nz = Math.ceil(this.d / s);
    this.C = new Float32Array(this.nx * this.nz * 3);
    this.D = new Float32Array(this.nx * this.nz * 2);
    this.ao = new Float32Array(this.nx * this.nz).fill(1);
    this.sun = new Float32Array(this.nx * this.nz);
    this.dir = new THREE.Vector3(...sunDir).normalize();
    this.room = () => 0; // id of the enclosure at (x, z); light stays inside it
  }
  each(x, z, r, fn) {
    const { x0, z0, s, nx, nz } = this;
    const i0 = Math.max(0, Math.floor((x - r - x0) / s)), i1 = Math.min(nx - 1, Math.ceil((x + r - x0) / s));
    const j0 = Math.max(0, Math.floor((z - r - z0) / s)), j1 = Math.min(nz - 1, Math.ceil((z + r - z0) / s));
    for (let j = j0; j <= j1; j++) for (let i = i0; i <= i1; i++) fn(x0 + (i + 0.5) * s, z0 + (j + 0.5) * s, j * nx + i);
  }
  light(x, z, col, power, r, through = false) {
    const c = new THREE.Color(col), id = this.room(x, z);
    this.each(x, z, r, (px, pz, o) => {
      const dx = x - px, dz = z - pz, q = (dx * dx + dz * dz) / (r * r);
      if (q >= 1) return;
      let f = 1 - q; f = f * f * (0.35 + 0.65 * f * f);
      if (!through && this.room(px, pz) !== id) f *= 0.25;
      f *= power;
      this.C[o * 3] += c.r * f; this.C[o * 3 + 1] += c.g * f; this.C[o * 3 + 2] += c.b * f;
      const l = Math.sqrt(dx * dx + dz * dz) + 0.6;
      this.D[o * 2] += (dx / l) * f; this.D[o * 2 + 1] += (dz / l) * f;
    });
  }
  /** Pool of sunlight landing at (x, z). */
  pool(x, z, r, k = 1, stretch = 1) {
    const id = this.room(x, z), ph = x * 1.7 + z;
    this.each(x, z, r * 1.6 * stretch, (px, pz, o) => {
      const dx = px - x, dz = (pz - z) / stretch, a = Math.atan2(dz, dx);
      const rr = r * (1 + 0.16 * Math.sin(a * 3 + ph) + 0.1 * Math.sin(a * 5 + ph * 2));
      const d = Math.hypot(dx, dz) / rr;
      let m = clamp((1.08 - d) / 0.22, 0, 1);
      // shadow of a broken rafter across the opening
      const bar = Math.abs(dx * 0.8 + dz * 0.6 - r * 0.25);
      m *= 0.35 + 0.65 * clamp((bar - 0.1) / 0.25, 0, 1);
      if (this.room(px, pz) !== id) m = 0;
      this.sun[o] = Math.max(this.sun[o], m * k);
    });
  }
  occlude(fn) { for (let j = 0; j < this.nz; j++) for (let i = 0; i < this.nx; i++) this.ao[j * this.nx + i] = fn(this.x0 + (i + 0.5) * this.s, this.z0 + (j + 0.5) * this.s); }
  shade(x, z, hw, hd, ry, k = 0.45, soft = 0.7) {
    const c = Math.cos(ry), s = Math.sin(ry);
    this.each(x, z, Math.hypot(hw, hd) + soft, (px, pz, o) => {
      const dx = px - x, dz = pz - z, lx = Math.abs(dx * c - dz * s) - hw, lz = Math.abs(dx * s + dz * c) - hd;
      const d = Math.hypot(Math.max(lx, 0), Math.max(lz, 0));
      const t = clamp(d / soft, 0, 1);
      this.ao[o] = Math.min(this.ao[o], 1 - k * (1 - t * t * (3 - 2 * t)));
    });
  }
  textures() {
    const N = this.nx * this.nz, a = new Uint8Array(N * 4), b = new Uint8Array(N * 4);
    for (let o = 0; o < N; o++) {
      for (let c = 0; c < 3; c++) a[o * 4 + c] = Math.round(Math.sqrt(Math.min(1, this.C[o * 3 + c] / RANGE)) * 255);
      a[o * 4 + 3] = Math.round(clamp(this.ao[o], 0, 1) * 255);
      const l = Math.hypot(this.D[o * 2], this.D[o * 2 + 1]), m = (this.C[o * 3] + this.C[o * 3 + 1] + this.C[o * 3 + 2]) / 3 + 0.05;
      const k = l > 0 ? Math.min(1, l / m) / l : 0;
      b[o * 4] = Math.round((this.D[o * 2] * k * 0.5 + 0.5) * 255); b[o * 4 + 1] = Math.round((this.D[o * 2 + 1] * k * 0.5 + 0.5) * 255);
      b[o * 4 + 2] = Math.round(clamp(this.sun[o], 0, 1) * 255); b[o * 4 + 3] = 255;
    }
    const tex = (d) => { const t = new THREE.DataTexture(d, this.nx, this.nz, THREE.RGBAFormat); t.magFilter = t.minFilter = THREE.LinearFilter; t.needsUpdate = true; return t; };
    return { L: tex(a), D: tex(b), rect: new THREE.Vector4(this.x0, this.z0, 1 / (this.nx * this.s), 1 / (this.nz * this.s)) };
  }
}

const C3 = (v) => ({ value: Array.isArray(v) ? new THREE.Color().setRGB(...v) : new THREE.Color(v) });

export function manorUniforms(bake, o = {}) {
  const T = bake.textures();
  return {
    uMnL: { value: T.L }, uMnD: { value: T.D }, uMnR: { value: T.rect },
    uMnSky: C3(o.sky || [0.4, 0.36, 0.46]), uMnGnd: C3(o.gnd || [0.28, 0.22, 0.22]), uMnKey: C3(o.key || [0.3, 0.25, 0.2]),
    uMnSun: C3(o.sun || [1.5, 1.05, 0.6]), uMnSunDir: { value: bake.dir.clone() }, uMnFill: C3(o.fill || [0.16, 0.14, 0.14]),
    uMnFog: C3(o.fog || 0x100c0c), uMnFogR: { value: new THREE.Vector2(...(o.fogR || [26, 60])) },
    uMnFocus: { value: new THREE.Vector4(0, 1, 0, 1) }, // player xyz, cutaway on
    uMnView: { value: new THREE.Vector4(0, 1, 0.7, 4.5) }, // horizontal direction to the camera, low cut, full height
    uMnEye: C3(DOOR_COL.a), uMnA: C3(DOOR_COL.a), uMnB: C3(DOOR_COL.b),
    uMnDoor: { value: new THREE.Vector4(1, 0, 0, 0) }, // open amount of a, b, secret, release
    uMnFx: { value: new THREE.Vector4(0, -100, 0, 0) }, // event wave centre xyz, age
    uMnFxC: C3([0, 0, 0]),
    uMnHide: { value: new THREE.Vector4(0, 0, 0, 0) }, // vault rect
    uMnReveal: { value: 1 },
    uMnRead: { value: [1, 1, 1, 1, 1, 1] },
    uEvent: { value: 0 }, uPhase: { value: 0 },
  };
}

// Walls and tall furniture between the camera and the player sink to a low curb.
// aC: anchor xz, inward normal * mode (0 none, 1 wall body, 2 wall dressing, 3 free-standing).
const CUT = /* glsl */`
uniform vec4 uMnFocus; uniform vec4 uMnView;
float mnCut(vec4 c){
  float m = length(c.zw);
  if (m < .5 || uMnFocus.w <= 0.) return 0.;
  vec2 n = c.zw / m, V = uMnView.xy, rel = c.xy - uMnFocus.xz;
  float f = dot(rel, V), s = abs(dot(rel, vec2(-V.y, V.x)));
  if (m > 4.5) return smoothstep(1.2, 3., f) * (1. - smoothstep(4., 9., s));
  if (m > 3.5) return smoothstep(1.5, 3.5, f) * (1. - smoothstep(2.5, 4.5, s)) * (1. - smoothstep(10., 13., f));
  if (m > 2.5) return smoothstep(1.2, 3., f) * (1. - smoothstep(4., 9., s));
  float back = smoothstep(.3, .62, -dot(n, V));
  // everything on the camera side of the player opens up
  float reach = mix(7., 22., smoothstep(2., 9., f));
  float fore = smoothstep(1., 3.5, f) * (1. - smoothstep(reach, reach + 6., s));
  float near = (1. - smoothstep(1.5, 4.5, length(rel - V * 2.))) * smoothstep(-.2, 1.2, f);
  return max(max(back, fore), near);
}
float mnCutH(float k){ return mix(uMnView.w + 3., uMnView.z, k); }
`;

const LIGHT = /* glsl */`
uniform sampler2D uMnL; uniform sampler2D uMnD; uniform vec4 uMnR;
uniform vec3 uMnSky; uniform vec3 uMnGnd; uniform vec3 uMnKey; uniform vec3 uMnSun; uniform vec3 uMnSunDir; uniform vec3 uMnFill;
uniform vec3 uMnFog; uniform vec2 uMnFogR;
uniform vec3 uMnEye; uniform vec3 uMnA; uniform vec3 uMnB; uniform vec4 uMnDoor;
uniform vec4 uMnFx; uniform vec3 uMnFxC; uniform vec4 uMnHide; uniform float uMnReveal;
uniform float uEvent; uniform float uPhase; uniform vec4 uMnFocus;
float mnSh = 1.;
vec2 mnUV(vec2 p){ return (p - uMnR.xy) * uMnR.zw; }
float mnSun(vec3 p){
  vec2 g = p.xz - uMnSunDir.xz * (p.y / uMnSunDir.y);
  float m = textureLod(uMnD, mnUV(g), 0.).b;
  if (m <= .01) return 0.;
  float n = textureLod(uNoise, g * .16 + vec2(uTime * .004, 0.), 0.).r;
  return smoothstep(.25, .6, m + (n - .5) * .5) * (.75 + .35 * n);
}
vec3 mnLight(vec3 alb, vec3 p, vec3 N, vec3 V, float gloss, float wrap){
  vec4 L = textureLod(uMnL, mnUV(p.xz + N.xz * .45), 0.);
  vec3 irr = L.rgb * L.rgb * ${RANGE.toFixed(1)};
  vec2 ld = textureLod(uMnD, mnUV(p.xz + N.xz * .45), 0.).rg * 2. - 1.;
  float y = max(p.y, 0.);
  float ao = mix(L.a, 1., smoothstep(.0, 1.6, y) * .85);
  ao *= 1. - .18 * (1. - smoothstep(0., .45, y)) * (1. - abs(N.y));
  vec3 amb = mix(uMnGnd, uMnSky, N.y * .5 + .5);
  float nk = dot(N, uSunDir);
  float key = smoothstep(-.1 - wrap, .3, nk) * mix(.2, 1., mnSh);
  vec3 c = alb * amb * ao + alb * uMnKey * key * mix(1., ao, .5);
  vec3 ldir = normalize(vec3(ld.x, .75, ld.y));
  float nl = dot(N, ldir);
  float resp = mix(.35, 1.2, smoothstep(-.4 - wrap, .55, nl));
  float fall = 1. - .45 * smoothstep(1.5, 4.5, y);
  float fl = .95 + .05 * sin(uTime * 1.7 + p.x * .4 + p.z * .3);
  vec3 B = irr * resp * fall * fl;
  B /= 1. + max(B.r, max(B.g, B.b)) * .3;
  c += alb * B * mix(1., ao, .6);
  float s = mnSun(p) * smoothstep(-.05 - wrap, .25, dot(N, uMnSunDir)) * mix(.15, 1., mnSh);
  c += alb * uMnSun * s;
  vec3 fv = uMnFocus.xyz + vec3(0., 2.2, 0.) - p; float fd = length(fv);
  float ff = clamp(1. - fd / 9., 0., 1.);
  c += alb * uMnFill * ff * ff * (.4 + .6 * clamp(dot(N, fv / max(fd, 1e-3)), 0., 1.));
  if (uMnFx.w > 0.) {
    float d = length(p.xz - uMnFx.xz), r = uMnFx.w * 16.;
    float w = exp(-abs(d - r) * 1.2) * (1. - smoothstep(.3, 1.6, uMnFx.w));
    c += (alb + .04) * uMnFxC * w;
  }
  if (gloss > 0.) {
    vec3 H = normalize(V + uSunDir);
    float sp = smoothstep(.35, .7, pow(max(dot(N, H), 0.), 36.));
    c += (alb * .5 + .4) * sp * gloss * (.25 + .5 * key + s) ;
    vec3 H2 = normalize(V + ldir);
    c += B * smoothstep(.4, .8, pow(max(dot(N, H2), 0.), 20.)) * gloss * .5;
    float fr = 1. - max(dot(N, V), 0.);
    c += (amb + B * .5) * fr * fr * gloss * .5;
  }
  return c;
}
vec3 mnFog(vec3 c, vec3 p){
  if (uMnReveal < 1.) {
    vec2 e = max(uMnHide.xy - p.xz, p.xz - uMnHide.zw);
    float inside = 1. - smoothstep(-.2, .6, max(e.x, e.y));
    c = mix(c, uMnFog, inside * (1. - uMnReveal));
  }
  float d = length(p - cameraPosition);
  return mix(c, uMnFog, smoothstep(uMnFogR.x, uMnFogR.y, d));
}
`;

// Shutters rise into a roll at the top, which then draws back into the posts.
// aC: centre xz, kind (-1 a, -2 b), -100 across x or -200 across z. Secret leaves slide: kind -3, aC.xy travel.
const DOOR_V = /* glsl */`
uniform vec4 uMnDoor;
vec3 mnDoor(vec3 p, vec4 c){
  if (c.w > -50.) return p;
  if (c.z < -2.5) { p.xz += c.xy * uMnDoor.z; return p; }
  float k = c.z > -1.5 ? uMnDoor.x : uMnDoor.y;
  float H = ${SHUTTER_H.toFixed(2)};
  float up = clamp(k / .75, 0., 1.), away = clamp((k - .7) / .3, 0., 1.);
  float y = p.y + up * H;
  p.y = y < H ? y : H + (y - H) * .1;
  vec2 d = p.xz - c.xy; vec2 ax = c.w > -150. ? vec2(1., 0.) : vec2(0., 1.);
  float t = dot(d, ax), side = t < 0. ? -1. : 1.;
  p.xz += ax * (side * 2.3 - t) * away;
  p.y -= away * .4;
  return p;
}`;

const SURF_V = /* glsl */`
attribute vec4 aS; attribute vec4 aC; varying vec4 vS; varying vec2 vT; varying float vCut; varying float vY0;
${CUT}
${DOOR_V}`;
const SURF_VERT = /* glsl */`
vS = aS; vT = uv; vCut = 100.; vY0 = transformed.y;
if (aS.y > 0. && aS.x >= 0.) {
  float ph = aS.w * 6.283 + transformed.x * .8 + transformed.z * .6;
  transformed += vec3(sin(uTime * 1.5 + ph + transformed.y * 2.) * .6, sin(uTime * 2.1 + ph) * .15, sin(uTime * 1.9 + ph * 1.3 + transformed.y * 3.) * .6) * aS.y;
}
if (aC.w < -50.) {
  transformed = mnDoor(transformed, aC);
  if (aC.z > -2.5) { float k = mnCut(vec4(aC.xy, 0., 3.)); transformed.y = min(transformed.y, mix(8., 1.1, k)); }
}
else {
  float k = mnCut(aC);
  if (k > 0.) {
    float h = mnCutH(k), m = length(aC.zw);
    if (m < 1.5) transformed.y = min(transformed.y, h);
    else if (m > 4.5) transformed.y = min(transformed.y, mix(8., 1.1, k));
    else vCut = h;
  }
}`;

const SURF_FRAG = /* glsl */`
if (vHdW.y > vCut) discard;
float fx = floor(vS.z + .5);
vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
vec3 P = vec3(vHdW.x, vY0, vHdW.z);
float wu = P.x + P.z;
vec2 wq = vec2(wu, P.y);
float macro = texture2D(uNoise, P.xz * .07 + P.y * .05).r;
vec3 alb0 = diffuseColor.rgb * tx * (.93 + macro * .14);
float ember = 0.;
if (fx == 10. || fx == 32. || fx == 34. || fx == 31.) {
  // wallpaper: stripes or damask, scorched from above and peeling to lath
  float burn = vS.w;
  vec3 col = alb0;
  if (fx == 10. || fx == 32.) {
    float st = abs(fract(wu * 1.6) - .5);
    col *= 1. - smoothstep(.28, .3, st) * .16 - (1. - smoothstep(.0, .02, abs(st - .22))) * .12;
    vec2 g = vec2(wu * 1.6, P.y * 1.6 + floor(wu * 1.6) * .5); vec2 f = fract(g) - .5;
    col = mix(col, col * 1.25 + .02, (1. - smoothstep(.1, .12, abs(f.x) * 1.4 + abs(f.y))) * .8);
  } else if (fx == 34.) {
    vec2 g = vec2(wu * 1.25, P.y * 1.0); g.x += mod(floor(g.y), 2.) * .5;
    vec2 f = fract(g) - .5; f.x = abs(f.x);
    float d = length(f * vec2(1.5, 1.)) - .3 + .05 * sin(atan(f.y, f.x) * 6.);
    float motif = 1. - smoothstep(-.01, .01, d);
    float inner = 1. - smoothstep(.0, .03, abs(d + .1));
    col = mix(col, col * 1.35 + vec3(.03, .02, .0), motif * .7 - inner * .5);
    col *= 1. - (1. - smoothstep(.0, .015, abs(f.x - .47))) * .1;
  }
  float n1 = texture2D(uNoise, wq * vec2(.11, .09)).g;
  float n2 = texture2D(uNoise, wq * vec2(.5, .16)).a;
  float n3 = texture2D(uNoise, wq * .23 + .4).r;
  float scorch = n1 * .8 + n2 * .35 + (P.y - 1.8) * .16 + (burn - .5) * .7;
  col *= mix(vec3(1.), vec3(.62, .5, .42), smoothstep(.5, .72, scorch));
  // peeled patches show plaster and lath
  float peel = n3 + (n2 - .5) * .25 + (burn - .5) * .3;
  if (fx != 31.) {
    float pm = smoothstep(.8, .82, peel);
    float lath = step(.3, fract(P.y * 7.));
    vec3 under = mix(vec3(.10, .07, .06), vec3(.30, .22, .16), lath) * (.8 + .4 * n2);
    col *= 1. - .35 * smoothstep(.76, .8, peel) * (1. - pm);
    col = mix(col, under, pm);
  }
  col = mix(col, vec3(.035, .028, .03) * (.7 + n2), smoothstep(.72, .9, scorch));
  alb0 = col;
} else if (fx == 14.) {
  vec2 g = vec2(wu / .4, P.y / .2); g.x += mod(floor(g.y), 2.) * .5;
  vec2 f = fract(g); vec2 e = min(f, 1. - f) * vec2(2., 1.);
  float h = hdHash(floor(g));
  alb0 *= mix(.7, 1., smoothstep(.03, .1, min(e.x, e.y))) * (.92 + .14 * h);
  float n1 = texture2D(uNoise, wq * vec2(.12, .1)).g, n2 = texture2D(uNoise, wq * vec2(.5, .14)).a;
  float sc = n1 * .8 + n2 * .35 + (P.y - 1.8) * .14 + (vS.w - .5) * .7;
  if (h > .93 && n1 > .45) alb0 = vec3(.16, .14, .14) * (.7 + n2 * .6);
  alb0 = mix(alb0, vec3(.04, .035, .04), smoothstep(.72, .95, sc) * .9);
} else if (fx == 15.) {
  vec2 g = vec2(wu / .5, P.y / .24); g.x += mod(floor(g.y), 2.) * .5;
  vec2 f = fract(g); vec2 e = min(f, 1. - f) * vec2(2., 1.);
  float k = smoothstep(.04, .12, min(e.x, e.y));
  alb0 = mix(alb0 * .45, alb0 * (.78 + .4 * hdHash(floor(g))) * (.9 + .15 * f.y), k);
  float n1 = texture2D(uNoise, wq * vec2(.12, .1)).g;
  alb0 *= mix(1., .35, smoothstep(.55, .85, n1 + (vS.w - .5) * .6 + (P.y - 2.) * .1));
} else if (fx == 25.) {
  // clinical wall panels with grime, cracks and missing plates
  vec2 g = vec2(wu / 1.6, (P.y - .9) / 1.3);
  vec2 f = fract(g), id = floor(g); vec2 e = min(f, 1. - f) * vec2(1.6, 1.3);
  float h = hdHash(id + 3.);
  float seam = smoothstep(.015, .04, min(e.x, e.y));
  alb0 *= mix(.45, 1., seam) * (.9 + .14 * h) * (.92 + .12 * f.y);
  vec2 bolt = abs(f - .5) * vec2(1.6, 1.3) - vec2(.68, .53);
  alb0 *= 1. - .4 * (1. - smoothstep(.02, .035, length(bolt)));
  float n1 = texture2D(uNoise, wq * vec2(.1, .08)).g, n2 = texture2D(uNoise, wq * vec2(.6, .08)).a;
  float grime = n1 * .7 + n2 * .4 + (vS.w - .5) * .6;
  alb0 = mix(alb0, alb0 * vec3(.45, .42, .5), smoothstep(.55, .8, grime));
  float cr = abs(texture2D(uNoise, wq * .18).r - .5);
  alb0 *= 1. - .6 * (1. - smoothstep(.0, .012, cr)) * step(.6, n1);
  if (h > .88 - vS.w * .1 && P.y > .9) {
    float rib = step(.5, fract(P.y * 5.));
    alb0 = mix(alb0, vec3(.05, .05, .08) + rib * .03, seam);
  }
  alb0 = mix(alb0, vec3(.03, .03, .04), smoothstep(.85, 1.05, grime + (P.y - 2.) * .1));
} else if (fx == 24.) {
  float n = texture2D(uNoise, P.xy * .25 + P.z * .2).g;
  float vein = 1. - smoothstep(0., .06, abs(sin((P.x + P.y * 1.3 + P.z) * 3. + n * 8.)));
  alb0 *= 1. - vein * .18;
} else if (fx == 27. || fx == 23.) {
  // charred timber with alligator cracks
  float cell = texture2D(uNoise, vT * vec2(.5, 1.1) + P.xz * .1).b;
  float crack = 1. - smoothstep(.12, .3, cell);
  alb0 *= .55 + .9 * cell;
  if (fx == 23.) {
    float n = texture2D(uNoise, P.xz * .2 + P.y * .3 + vec2(uTime * .03, uTime * .02)).r;
    ember = crack * smoothstep(.3, .7, n) * (.65 + .35 * sin(uTime * 2.3 + P.x * 2. + P.z));
  }
} else if (fx == 33.) {
  float s = step(.5, fract((P.x + P.z) * 1.6 + P.y * 1.6));
  alb0 = mix(vec3(.04, .04, .05), alb0, s);
} else if (fx == 35.) {
  float n = texture2D(uNoise, P.xz * .3 + P.y * .25).r;
  float up = smoothstep(.1, .7, vN0.y + (n - .5) * 1.2);
  alb0 = mix(alb0, vec3(.12, .22, .05) * (.7 + .6 * n), up * .85);
} else if (fx == 36.) {
  vec2 g = fract(vT * 6.);
  alb0 *= mix(.25, 1., step(.3, g.x) * step(.3, g.y));
}
diffuseColor.rgb = alb0;
`;

const SURF_OUT = /* glsl */`
{
  mnSh = hdShadow;
  vec3 Vw = normalize(cameraPosition - vHdW);
  vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
  vec3 alb = diffuseColor.rgb;
  float nv = max(dot(Nw, Vw), 0.);
  vec3 o;
  if (fx == 3.) o = alb * (1.3 + 1.2 * nv * nv);
  else if (fx == 6.) o = alb * (1.1 + .9 * nv * nv) * (1. + .04 * sin(uTime * 3. + vHdW.x * 2.));
  else if (fx == 11.) { float ph = vS.w; float k = .3 + .7 * smoothstep(.25, .75, .5 + .5 * sin(uTime * (1.5 + ph * 3.) + ph * 40.)); o = alb * (k * 2.2 + uEvent * 2.); }
  else if (fx == 12.) { float n = texture2D(uNoise, vec2(wu * 1.5, vHdW.y * 1.2 - uTime * 1.6)).r; o = mix(alb * vec3(1.8, .7, .35), vec3(3.2, 2.1, .8), smoothstep(.3, .8, n * .6 + nv * .5)); }
  else if (fx == 13.) {
    vec2 q = abs(Nw.y) > .7 ? vHdW.xz * .5 : vec2(wu * .7, vHdW.y * .5 - uTime * .15);
    float n = texture2D(uNoise, q + vec2(uTime * .02, 0.)).r, n2 = texture2D(uNoise, q * 1.7 + .3 - vec2(0., uTime * .1)).b;
    o = alb * (.7 + .6 * nv + .6 * n + .5 * smoothstep(.6, .9, n2) + uEvent);
  }
  else if (fx == 16.) { float w = fract(vT.x * .5 - uTime * .8); float k = smoothstep(0., .15, w) * (1. - smoothstep(.15, .7, w)); o = alb * (.6 + k * 1.8 + uEvent * 2.) * (.7 + .5 * nv); }
  else if (fx == 20.) { float e = max(uMnEye.r, max(uMnEye.g, uMnEye.b)); o = vec3(.03, .03, .04) + uMnEye * alb.r * (1.8 + 2.2 * nv * nv) * (.9 + .1 * sin(uTime * 3.)) + vec3(.6) * pow(nv, 4.) * e * alb.r; }
  else if (fx == 21. || fx == 22.) {
    vec3 dc = fx == 21. ? uMnA : uMnB; float op = fx == 21. ? uMnDoor.x : uMnDoor.y;
    float pulse = mix(.8 + .35 * sin(uTime * 3.5), 1.15, op);
    o = dc * (1.1 + .9 * nv) * pulse * alb.r;
  }
  else if (fx == 26.) o = alb * (.85 + .25 * nv);
  else if (fx == 30.) {
    float t = uTime * 9. + vS.w * 50.;
    float on = step(.18, hdHash(vec2(floor(t), vS.w))) + step(.6, fract(uTime * .23 + vS.w));
    o = alb * mix(.15, 2.2, min(on, 1.));
  }
  else if (fx == 37.) { float sc = .75 + .25 * sin(vHdW.y * 60. - uTime * 5.); o = alb * (1.2 + 1.5 * (1. - nv)) * sc * (.85 + .15 * sin(uTime * 2.)); }
  else if (fx == 38.) o = alb;
  else if (fx == 39.) o = mix(alb * (.25 + 1.6 * (1. - uMnDoor.w) * (.8 + .2 * sin(uTime * 2.5))), alb * .3, uMnDoor.w);
  else {
    float gl = fx == 1. ? .45 : fx == 7. ? .8 : fx == 8. ? .2 : fx == 14. ? .3 : fx == 24. ? .3 : fx == 25. ? .15 : fx == 28. || fx == 29. ? .4 : 0.;
    if (fx == 28.) alb = uMnA * alb.r; else if (fx == 29.) alb = uMnB * alb.r;
    o = mnLight(alb, vHdW, Nw, Vw, gl, fx == 5. || fx == 17. || fx == 4. ? .4 : 0.);
    if (fx == 7.) {
      vec3 R = reflect(-Vw, Nw);
      float env = smoothstep(-.3, .6, R.y) * .55 + smoothstep(.5, .8, sin(R.x * 5. + R.z * 3. + R.y * 2.)) * .4;
      o = o * (.6 + env * .8) + alb * (1. - nv) * (1. - nv) * .35;
    } else if (fx == 2.) {
      float d = fract(wu * .7 + vHdW.y * .6 + Vw.x * .3);
      float g = step(.5, d) * step(d, .62) + step(.68, d) * step(d, .72);
      o = mix(alb * .45, vec3(.25, .36, .52), .4) + g * .14 + (1. - nv) * .18;
    } else if (fx == 17. || fx == 4.) o += alb * (1. - nv) * (1. - nv) * .4;
    else if (fx == 28. || fx == 29.) o += alb * .18;
    else if (fx == 23.) o += vec3(3.2, .9, .15) * ember;
  }
  // dark rim along a cut edge
  o *= mix(.35, 1., smoothstep(0., .06, vCut - vHdW.y));
  outgoingLight = mnFog(o, vHdW);
}`;

export function surfaceMat(u) {
  return toon({
    vertexColors: true, key: 'manor-surf', fog: false,
    uniforms: { uSurf: { value: surfaceArray() }, ...u },
    vhead: SURF_V + 'varying vec3 vN0;', vert: SURF_VERT + 'vN0 = objectNormal;',
    fhead: `uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT; varying float vCut; varying float vY0; varying vec3 vN0; ${LIGHT}`,
    frag: SURF_FRAG, outc: SURF_OUT,
  });
}

/** Shadow caster for sliding doors. */
export function doorDepth(u) {
  const m = new THREE.MeshDepthMaterial();
  m.customProgramCacheKey = () => 'manor-door-depth';
  m.onBeforeCompile = (s) => {
    s.uniforms.uMnDoor = u.uMnDoor;
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\nattribute vec4 aC;\n${DOOR_V}`).replace('#include <begin_vertex>', '#include <begin_vertex>\ntransformed = mnDoor(transformed, aC);');
  };
  return m;
}

/** Painted decals. aS.z: 0 lit, 1 self-lit, 2 window view, 3 torn carpet (local uv in -aS.x-1, aS.y), 4 glowing inlay. */
export function artMat(u, map) {
  return toon({
    map, vertexColors: true, key: 'manor-art', fog: false, side: THREE.DoubleSide,
    uniforms: { ...u },
    vhead: SURF_V, vert: SURF_VERT,
    fhead: `varying vec4 vS; varying vec2 vT; varying float vCut; varying float vY0; ${LIGHT}`,
    frag: /* glsl */`
      if (vHdW.y > vCut) discard;
      float mode = floor(vS.z + .5);
      if (mode == 4.) { float l = max(diffuseColor.r, max(diffuseColor.g, diffuseColor.b)); if (l < .12) discard; }
      if (mode == 3.) {
        // burnt and torn holes in carpets
        float n = texture2D(uNoise, vHdW.xz * .13).r * .65 + texture2D(uNoise, vHdW.xz * .45).a * .35;
        vec2 q = vec2(-vS.x - 1., vS.y), e = min(q, 1. - q);
        float edge = min(e.x, e.y);
        float t = n - (vS.w - .5) * .3 - (1. - smoothstep(0., .05, edge)) * .08;
        if (t < .16) discard;
        diffuseColor.rgb *= mix(vec3(.15, .1, .09), vec3(1.), smoothstep(.16, .3, t));
        diffuseColor.rgb *= .85 + .25 * texture2D(uNoise, vHdW.xz * .05).g;
      }`,
    outc: /* glsl */`
      mnSh = hdShadow;
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
      vec3 alb = diffuseColor.rgb;
      if (mode == 1. || mode == 4.) outgoingLight = alb * (.97 + .03 * sin(uTime * 3. + vHdW.y * 20.));
      else if (mode == 2.) {
        float g = fract((vHdW.x + vHdW.z) * .45 + vHdW.y * .35 + (Vw.x + Vw.z) * .6);
        float gl = smoothstep(.5, .52, g) * (1. - smoothstep(.6, .62, g));
        outgoingLight = alb + gl * .08;
      } else if (mode == 3.) outgoingLight = mnLight(alb, vHdW, vec3(0., 1., 0.), Vw, 0., .2);
      else { outgoingLight = mnLight(alb, vHdW, Nw, Vw, 0., .1); outgoingLight = max(outgoingLight, alb * .32); }
      outgoingLight = mnFog(outgoingLight, vHdW);`,
  });
}

/**
 * Floor. `map` holds the painted layout; aS.z is the pattern, aS.w its wear, aS.xy the room-local offset.
 * 0 planks, 1 parquet, 2 checker marble, 3 flagstone, 4 small tiles, 5 lab tiles, 6 metal plate, 7 concrete, 8 crosswise planks
 */
export function floorMat(u, map) {
  return toon({
    map, key: 'manor-floor', fog: false,
    uniforms: { ...u },
    vhead: 'attribute vec4 aS; varying vec4 vS;', vert: 'vS = aS;',
    fhead: `varying vec4 vS; ${LIGHT}
      float ln(float e, float w){ float aa = fwidth(e) + .002; return 1. - smoothstep(w, w + aa * 1.5 + .006, e); }`,
    frag: /* glsl */`
      float st = floor(vS.z + .5), wear = vS.w;
      vec2 p = vHdW.xz;
      float n1 = texture2D(uNoise, p * .045).r, n2 = texture2D(uNoise, p * .17).g, n3 = texture2D(uNoise, p * .6).a;
      float pat = 1., gloss = .15, line = 0.;
      vec3 alb = diffuseColor.rgb;
      if (st == 0. || st == 8.) {
        vec2 q = st == 8. ? p.yx : p;
        vec2 fp = vec2(q.x / 2.4, q.y / .34); fp.x += hdHash(vec2(floor(fp.y), 3.)) * 3.;
        vec2 id = floor(fp), f = fract(fp); float h = hdHash(id);
        vec2 e = min(f, 1. - f) * vec2(2.4, .34);
        line = ln(min(e.x, e.y), .008);
        float grain = texture2D(uNoise, vec2(q.x * .04 + h, q.y * .7 + h)).a;
        pat = (.82 + .32 * h) * (.9 + .2 * grain);
        if (h > 1. - wear * .07 && n1 > .4) { pat = .12; gloss = 0.; }
      } else if (st == 1.) {
        vec2 r = mat2(.7071, -.7071, .7071, .7071) * p / 1.5;
        vec2 id = floor(r), f = fract(r); float sw = mod(id.x + id.y, 2.);
        vec2 g = sw > .5 ? f : f.yx; float sub = floor(g.y * 3.);
        float h = hdHash(id + sub * 7.);
        vec2 e = min(f, 1. - f) * 1.5; float e2 = (.5 - abs(fract(g.y * 3.) - .5)) * .5;
        line = ln(min(min(e.x, e.y), e2), .008);
        pat = (.94 + .1 * h) * (sw > .5 ? 1.03 : .96) * (.92 + .16 * texture2D(uNoise, vec2(g.x * .1 + h, g.y * .8)).a);
        gloss = .25;
      } else if (st == 2.) {
        vec2 r = mat2(.7071, -.7071, .7071, .7071) * p / 1.3;
        vec2 id = floor(r), f = fract(r); float ck = mod(id.x + id.y, 2.), h = hdHash(id);
        vec2 e = min(f, 1. - f) * 1.3; line = ln(min(e.x, e.y), .01);
        float v = 1. - smoothstep(0., .07, abs(sin((p.x * .8 + p.y * 1.1) * 2.5 + n2 * 9. + h * 6.)));
        pat = mix(1.1, .68, ck) * (.93 + .12 * h) * (1. - v * .15);
        if (h > 1. - wear * .12) pat *= .6 + .3 * n3;
        gloss = .5;
      } else if (st == 3.) {
        vec2 fp = p / vec2(1.4, 1.0); fp.x += mod(floor(fp.y), 2.) * .5 + hdHash(vec2(floor(fp.y), 1.)) * .3;
        vec2 id = floor(fp), f = fract(fp); vec2 e = min(f, 1. - f) * vec2(1.4, 1.);
        line = ln(min(e.x, e.y) + (n3 - .5) * .04, .025);
        pat = (.78 + .35 * hdHash(id)) * (.88 + .24 * n3) * mix(.85, 1., smoothstep(0., .12, min(e.x, e.y)));
        gloss = .08;
      } else if (st == 4.) {
        vec2 fp = p / .6; vec2 id = floor(fp), f = fract(fp); vec2 e = min(f, 1. - f) * .6;
        line = ln(min(e.x, e.y), .012);
        float ck = mod(id.x + id.y, 2.);
        alb = mix(alb, alb * vec3(.55, .62, .75), ck);
        pat = .92 + .14 * hdHash(id); gloss = .35;
        if (hdHash(id + 9.) > 1. - wear * .1) pat = .3;
      } else if (st == 5.) {
        vec2 fp = p / 1.2; vec2 id = floor(fp), f = fract(fp); vec2 e = min(f, 1. - f) * 1.2;
        line = ln(min(e.x, e.y), .012);
        pat = (.9 + .14 * hdHash(id)) * (mod(id.x + id.y, 2.) > .5 ? .94 : 1.03) * (.95 + .1 * n3);
        gloss = .45;
      } else if (st == 6.) {
        vec2 fp = p / 2.; vec2 id = floor(fp), f = fract(fp); vec2 e = min(f, 1. - f) * 2.;
        line = ln(min(e.x, e.y), .02);
        vec2 d = mat2(.7071, -.7071, .7071, .7071) * p * 5.;
        float tread = step(.6, fract(d.x)) * step(.5, fract(d.y * .5 + floor(d.x) * .5));
        pat = (.88 + .2 * hdHash(id)) * (1. + tread * .1) * mix(.8, 1., smoothstep(.03, .1, min(e.x, e.y)));
        float rv = 1. - smoothstep(.03, .05, length(abs(f - .5) * 2. - .86));
        pat += rv * .4; gloss = .35;
      } else {
        vec2 fp = p / 3.; vec2 id = floor(fp), f = fract(fp); vec2 e = min(f, 1. - f) * 3.;
        line = ln(min(e.x, e.y), .015);
        pat = (.9 + .15 * hdHash(id)) * (.85 + .3 * n2) * (.92 + .16 * n3); gloss = .1;
      }
      alb *= pat * (1. - line * (st == 1. ? .25 : .4));
      alb *= .86 + .28 * n1;
      // cracks and soot
      float cr = abs(texture2D(uNoise, p * .11 + .3).g - .5);
      float crack = (1. - smoothstep(.0, .01, cr)) * smoothstep(.45, .6, n1) * wear;
      alb *= 1. - crack * .6;
      diffuseColor.rgb = alb;`,
    outc: /* glsl */`
      mnSh = hdShadow;
      vec3 Vw = normalize(cameraPosition - vHdW);
      vec3 o = mnLight(diffuseColor.rgb, vHdW, vec3(0., 1., 0.), Vw, 0., 0.);
      float s2 = p.x * .35 - p.y * .5 + Vw.x * 1.5 + Vw.z + (n1 - .5) * .8;
      float sh = smoothstep(.55, .95, sin(s2 * 1.3)) * .6 + smoothstep(.8, 1., sin(s2 * 3.1 + 1.)) * .4;
      vec4 L = textureLod(uMnL, mnUV(p), 0.);
      vec3 irr = L.rgb * L.rgb * ${RANGE.toFixed(1)};
      o += (uMnSky * .5 + irr * .6) * gloss * (sh * .35 + .1) * (1. - line) * (.5 + n2);
      outgoingLight = mnFog(o, vHdW);`,
  });
}

/** The civic foliage material, relit by the mansion's baked light and cut with its walls. */
export function leafMat(u, gain = 1) {
  const head = `${LIGHT}
    vec3 civLights(vec3 w, vec3 n){ vec4 L = textureLod(uMnL, mnUV(w.xz), 0.); return L.rgb * L.rgb * ${(RANGE * 0.8).toFixed(1)} + uMnSun * mnSun(w) * .8; }
    vec3 civHaze(vec3 c, vec3 w){ return mnFog(c * ${gain.toFixed(2)}, w); }`;
  const m = floraMat(u, head), prev = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'manor-flora' + gain;
  m.onBeforeCompile = (s, r) => {
    prev(s, r);
    s.vertexShader = s.vertexShader.replace('void main() {', `attribute vec4 aCut; varying float vCut;\n${CUT}\nvoid main() {`)
      .replace('vec3 off; transformed = civLeaf(off);', 'vec3 off; transformed = civLeaf(off); float ck = mnCut(aCut); vCut = ck > 0. ? mnCutH(ck) : 100.;');
    s.fragmentShader = s.fragmentShader.replace('void main() {', 'varying float vCut;\nvoid main() {').replace('vec4 tx = diffuseColor;', 'if (vHdW.y > vCut + .25) discard;\nvec4 tx = diffuseColor;');
  };
  m.fog = false;
  return m;
}

/** Clear glass. aS.z adds opacity; aS.w marks shards that glow at their broken edge (uv.y). */
export function glassMat(u) {
  return shader({
    uniforms: { ...u }, vertexColors: true, transparent: true, depthWrite: false, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aS; attribute vec4 aC; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vS; varying vec2 vU; varying float vCut; ${CUT}
      void main(){ vW = position; vN = normal; vC = color; vS = aS; vU = uv; float k = mnCut(aC); vCut = k > 0. ? mnCutH(k) : 100.; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec3 uMnSky; uniform float uEvent; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vS; varying vec2 vU; varying float vCut;
      void main(){
        if (vW.y > vCut) discard;
        vec3 V = normalize(cameraPosition - vW), N = normalize(vN);
        float fr = 1. - abs(dot(N, V));
        float g = fract((vW.x + vW.z) * .6 + vW.y * .5 + (V.x + V.z) * .5);
        float gl = smoothstep(.50, .53, g) * (1. - smoothstep(.60, .63, g)) + smoothstep(.68, .70, g) * (1. - smoothstep(.72, .74, g));
        float a = .12 + vS.z + fr * fr * .5 + gl * .18;
        vec3 c = vC * (.8 + gl * .8 + fr * .6);
        if (vS.w < 0.) {
          // glowing fluid
          if (!gl_FrontFacing) discard;
          vec2 q = vec2((vW.x + vW.z) * .5, vW.y * .35 - uTime * .12);
          float n = texture2D(uNoise, q).r, n2 = texture2D(uNoise, q * 2.1 + .3).b;
          a = .3 + fr * .45 + n * .12;
          c = vC * (.5 + .6 * n + .4 * smoothstep(.6, .9, n2) + fr * .9);
        } else if (vS.w > 0.) {
          float e = smoothstep(.75, 1., vU.y);
          float cr = 1. - smoothstep(0., .012, abs(texture2D(uNoise, vU * vec2(.9, .6) + vW.xz * .2).r - .5));
          a += e * .5 + cr * .3; c += vC * (e * 1.2 + cr * .8);
        }
        gl_FragColor = vec4(hdDim(c * (1. + uEvent * .5)), clamp(a, 0., .9));
      }`,
  });
}

// ---------------------------------------------------------------- effects
const ADD = { transparent: true, depthWrite: false, blending: THREE.AdditiveBlending };

/** Shafts of light: [{ a: top, b: floor, r0, r1, col, k }]. */
export function shafts(u, list) {
  if (!list.length) return null;
  const P = [], N = [], C = [], D = [], I = [], sides = 18, rows = 5;
  list.forEach((B, bi) => {
    const a = new THREE.Vector3(...B.a), b = new THREE.Vector3(...B.b), Y = b.clone().sub(a).normalize();
    const X = new THREE.Vector3().crossVectors(Math.abs(Y.y) > 0.95 ? new THREE.Vector3(1, 0, 0) : new THREE.Vector3(0, 1, 0), Y).normalize(), Z = new THREE.Vector3().crossVectors(X, Y);
    const c = new THREE.Color(B.col);
    for (const [layer, sc, kk] of [[0, 1.05, 0.8], [1, 0.6, 1]]) {
      const v0 = P.length / 3;
      for (let j = 0; j <= rows; j++) {
        const t = j / rows, r = (B.r0 + (B.r1 - B.r0) * t) * sc;
        for (let i = 0; i <= sides; i++) {
          const an = (i / sides) * Math.PI * 2, n = X.clone().multiplyScalar(Math.cos(an)).addScaledVector(Z, Math.sin(an));
          const p = a.clone().lerp(b, t).addScaledVector(n, r);
          P.push(p.x, p.y, p.z); N.push(n.x, n.y, n.z); C.push(c.r, c.g, c.b); D.push(B.k * kk, i / sides, t, bi * 0.37 + layer * 0.5);
        }
      }
      for (let j = 0; j < rows; j++) for (let i = 0; i < sides; i++) { const q = v0 + j * (sides + 1) + i; I.push(q, q + 1, q + sides + 2, q, q + sides + 2, q + sides + 1); }
    }
  });
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(N, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setAttribute('aD', new THREE.Float32BufferAttribute(D, 4)); g.setIndex(I);
  const m = new THREE.Mesh(g, shader({
    uniforms: { uMnHide: u.uMnHide, uMnReveal: u.uMnReveal, uEvent: u.uEvent }, vertexColors: true, ...ADD, side: THREE.DoubleSide,
    vertexShader: `attribute vec4 aD; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vD;
      void main(){ vW = position; vN = normal; vC = color; vD = aD; gl_Position = projectionMatrix * viewMatrix * vec4(position, 1.); }`,
    fragmentShader: `uniform vec4 uMnHide; uniform float uMnReveal; uniform float uEvent; varying vec3 vW; varying vec3 vN; varying vec3 vC; varying vec4 vD;
      void main(){
        vec3 toC = cameraPosition - vW; float d = length(toC); vec3 V = toC / max(d, 1e-3);
        float f = abs(dot(normalize(vN + 1e-5), V)); f = f * f * (.5 + .5 * f);
        float an = vD.y * 6.2832; vec2 ring = vec2(cos(an), sin(an)) * .35;
        float s1 = texture2D(uNoise, ring + vD.w + vec2(uTime * .006, vD.z * .05)).r;
        float s2 = texture2D(uNoise, ring * 2.3 + vD.w * 2. - vec2(0., uTime * .01)).g;
        float streak = .5 + .9 * smoothstep(.35, .75, s1 * .6 + s2 * .4);
        float dust = .8 + .4 * texture2D(uNoise, vW.xy * .08 + vec2(uTime * .01, -uTime * .015)).a;
        float along = smoothstep(.1, .6, vD.z) * (1. - smoothstep(.75, 1., vD.z));
        vec2 e = max(uMnHide.xy - vW.xz, vW.xz - uMnHide.zw);
        float vis = mix(uMnReveal, 1., smoothstep(-.2, .6, max(e.x, e.y)));
        float k = vD.x * f * streak * dust * along * smoothstep(2., 7., d) * vis * (1. + uEvent);
        gl_FragColor = vec4(hdDim(vC * k), 1.);
      }`,
  }));
  m.renderOrder = 6; return m;
}

/**
 * One batch of billboards.
 * kind 0 glow, 1 dust, 2 ember, 3 sparkle, 4 bubble, 5 smoke, 6 mist, 7 flame
 * grp: 0 always, 1 switch colour, 2 door a, 3 door b, 4 event only, 5 until the key is taken, 6.. unread diary
 */
export class Motes {
  constructor(seed = 3) { this.list = []; this.R = rng(seed); }
  add(kind, p, col, size, o = {}) {
    const c = new THREE.Color(col), k = o.k ?? 1;
    this.list.push({ kind, p, c: [c.r * k, c.g * k, c.b * k], size, a: o.a ?? 0, b: o.b ?? 0, grp: o.grp ?? 0, cut: o.cut || [0, 0, 0, 0], seed: this.R() });
  }
  many(kind, n, p, col, size, o = {}) {
    n = Math.max(1, Math.round(n * QUALITY.k));
    const sp = o.spread || [0, 0, 0];
    for (let i = 0; i < n; i++) this.add(kind, [p[0] + (this.R() - 0.5) * 2 * sp[0], p[1] + (this.R() - 0.5) * 2 * sp[1], p[2] + (this.R() - 0.5) * 2 * sp[2]], Array.isArray(col) ? col[i % col.length] : col, size * (0.7 + this.R() * 0.6), o);
  }
  build(u) {
    const n = this.list.length; if (!n) return null;
    const P = new Float32Array(n * 12), C = new Float32Array(n * 12), A = new Float32Array(n * 16), B = new Float32Array(n * 16), K = new Float32Array(n * 16), I = new Uint32Array(n * 6);
    this.list.forEach((s, i) => {
      [[-1, -1], [1, -1], [1, 1], [-1, 1]].forEach(([x, y], k) => {
        const v = i * 4 + k; P.set(s.p, v * 3); C.set(s.c, v * 3); A.set([x, y, s.kind, s.size], v * 4); B.set([s.a, s.b, s.seed, s.grp], v * 4); K.set(s.cut, v * 4);
      });
      I.set([i * 4, i * 4 + 1, i * 4 + 2, i * 4, i * 4 + 2, i * 4 + 3], i * 6);
    });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.BufferAttribute(P, 3)); g.setAttribute('aCol', new THREE.BufferAttribute(C, 3));
    g.setAttribute('aA', new THREE.BufferAttribute(A, 4)); g.setAttribute('aB', new THREE.BufferAttribute(B, 4)); g.setAttribute('aC', new THREE.BufferAttribute(K, 4));
    g.setIndex(new THREE.BufferAttribute(I, 1));
    const m = shader({
      transparent: true, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor,
      uniforms: { ...u },
      vertexShader: /* glsl */`${CUT}
        uniform vec3 uMnEye; uniform vec3 uMnA; uniform vec3 uMnB; uniform vec4 uMnDoor; uniform vec4 uMnFx; uniform vec3 uMnFxC; uniform vec4 uMnHide; uniform float uMnReveal; uniform float uEvent; uniform vec2 uMnFogR; uniform float uMnRead[6];
        attribute vec3 aCol; attribute vec4 aA; attribute vec4 aB; attribute vec4 aC;
        varying vec2 vQ; varying vec3 vC; varying vec3 vK;
        void main(){
          float kind = aA.z, size = aA.w, s = aB.z, t = uTime, grp = aB.w;
          vec3 p = position, col = aCol; float al = 1.;
          float h1 = fract(s * 91.7), h2 = fract(s * 47.3), h3 = fract(s * 13.1);
          vec2 ext = vec2(1.);
          if (kind < .5) { al = 1. + aB.x * (sin(t * 7. + s * 30.) * .6 + sin(t * 11.3 + s * 17.) * .4); }
          else if (kind < 1.5) {
            p += vec3(sin(t * .23 + s * 40.) * .5, sin(t * .17 + s * 20.) * .4, cos(t * .19 + s * 30.) * .5);
            al = .45 + .55 * sin(t * (1. + h1) + s * 50.);
          } else if (kind < 2.5) {
            float k = fract(t * (.12 + h1 * .14) + s);
            p += vec3((h2 - .5) * aB.y + sin(t * 1.3 + s * 30.) * .35 * k + k * .6, k * aB.x, (h3 - .5) * aB.y + cos(t * 1.1 + s * 20.) * .3 * k);
            al = smoothstep(0., .08, k) * (1. - k) * (.6 + .4 * sin(t * 9. + s * 50.));
            col = mix(col, col * vec3(1., .4, .2), k);
          } else if (kind < 3.5) {
            float k = fract(t * (.15 + h1 * .15) + s), an = h2 * 6.283 + t * .4;
            p += vec3(cos(an) * aB.y * (.3 + h3 * .7), k * aB.x, sin(an) * aB.y * (.3 + h3 * .7));
            al = sin(k * 3.1416) * (.6 + .4 * sin(t * 5. + s * 60.));
          } else if (kind < 4.5) {
            float k = fract(t * (.2 + h1 * .2) + s), an = h2 * 6.283;
            p += vec3(cos(an) * aB.y * h3 + sin(t * 3. + s * 50.) * .03, k * aB.x, sin(an) * aB.y * h3);
            al = smoothstep(0., .1, k) * (1. - smoothstep(.85, 1., k));
          } else if (kind < 5.5) {
            float k = fract(t * .12 + s);
            p += vec3(sin(k * 5. + s * 30.) * .3 * k + k * .8, k * aB.x, cos(k * 4. + s * 20.) * .2 * k);
            size *= .4 + k * 1.3; al = smoothstep(0., .2, k) * (1. - smoothstep(.4, 1., k)) * aB.y;
          } else if (kind < 6.5) {
            p += vec3(sin(t * .1 + s * 20.) * 1.2, 0., cos(t * .08 + s * 13.) * .8); ext = vec2(1., .4);
          } else {
            float k = fract(t * (1.1 + h1 * .8) + s);
            p += vec3((h2 - .5) * aB.y * (1. - k), k * aB.x, (h3 - .5) * aB.y * (1. - k));
            size *= 1. - k * .7; al = smoothstep(0., .15, k) * (1. - k); ext = vec2(.8, 1.3);
            col = mix(col, col * vec3(1., .35, .15), k);
          }
          if (grp > .5 && grp < 1.5) col = uMnEye * aCol.r;
          else if (grp > 1.5 && grp < 2.5) col = uMnA * aCol.r * mix(1., .5, uMnDoor.x);
          else if (grp > 2.5 && grp < 3.5) col = uMnB * aCol.r * mix(1., .5, uMnDoor.y);
          else if (grp > 3.5 && grp < 4.5) {
            float age = uMnFx.w; float an = h2 * 6.283;
            p = uMnFx.xyz + vec3(cos(an) * (age * 3. * (.4 + h3)), age * (1. + h1 * 2.) - age * age * 1.5, sin(an) * (age * 3. * (.4 + h3)));
            al = age > 0. ? max(0., 1. - age / 1.2) : 0.; col = uMnFxC * aCol.r;
          } else if (grp > 5.5) al *= uMnRead[int(grp - 5.5)];
          else if (grp > 4.5) al *= 1. - uMnDoor.w;
          float ck = mnCut(aC); if (ck > 0.) al *= 1. - ck * step(1., position.y);
          vec2 e = max(uMnHide.xy - position.xz, position.xz - uMnHide.zw);
          al *= mix(uMnReveal, 1., smoothstep(-.2, .6, max(e.x, e.y)));
          vec3 toC = cameraPosition - p; float d = length(toC);
          al *= 1. - smoothstep(uMnFogR.x, uMnFogR.y, d);
          if (kind < .5) p += toC / max(d, 1e-3) * min(size * .4, .8);
          vec4 mv = viewMatrix * vec4(p, 1.);
          if (kind > .5 && kind < 3.5) size = max(size, d * .0025);
          mv.xy += aA.xy * size * ext;
          vQ = aA.xy; vC = col; vK = vec3(kind, max(al, 0.), s);
          gl_Position = al <= .001 ? vec4(2., 2., 2., 1.) : projectionMatrix * mv;
        }`,
      fragmentShader: /* glsl */`
        varying vec2 vQ; varying vec3 vC; varying vec3 vK;
        void main(){
          float r = length(vQ); if (r > 1.) discard;
          float kind = vK.x, a;
          if (kind > 4.5 && kind < 5.5) {
            float n = texture2D(uNoise, vQ * .3 + vK.z * 7. - vec2(0., uTime * .05)).r;
            a = smoothstep(1., .1, r + (n - .5) * .7) * (1. - r) * vK.y;
            gl_FragColor = vec4(vC * a, a); return;
          }
          if (kind < .5) { a = 1. - r; a = a * a * (.5 + .5 * a); }
          else if (kind > 2.5 && kind < 3.5) { vec2 q = abs(vQ); a = (1. - smoothstep(0., .45, r)) + max(0., 1. - (q.x * 7. + q.y)) + max(0., 1. - (q.y * 7. + q.x)); a *= .8; }
          else if (kind > 3.5 && kind < 4.5) a = smoothstep(.55, .85, r) * (1. - smoothstep(.85, 1., r)) * .8 + (1. - smoothstep(.1, .3, length(vQ - vec2(-.35, .35))));
          else if (kind > 5.5 && kind < 6.5) { float n = texture2D(uNoise, vQ * vec2(.35, .18) + vK.z * 9. + vec2(uTime * .012, 0.)).r; a = (1. - r) * (1. - r) * smoothstep(.2, .8, n) * 1.6; }
          else if (kind > 6.5) { a = 1. - r; a = a * a * 1.5; }
          else a = 1. - smoothstep(.1, 1., r);
          gl_FragColor = vec4(vC * max(a * vK.y, 0.) * (1. - uDim), 0.);
        }`,
    });
    const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = 8; return mesh;
  }
}
