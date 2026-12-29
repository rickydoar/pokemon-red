import * as THREE from 'three';
import { toon } from '../../../shared.js';
import { surfaceArray } from '../../../town/tex.js';
import { WATER_Y, NUGGET } from '../../geo.js';

// Surfaces of Nugget Bridge. The architecture shading repeats that of the river arena
// (src/hd/arenas/river/mats.js) so the arena's parts can be used as they are, with the
// damp band moved to the overworld waterline. The deck borrows the arena plaza's paving.

const DECK = 9;
export { DECK };

const glc = (hex) => { const c = new THREE.Color(hex); return `vec3(${c.r.toFixed(4)},${c.g.toFixed(4)},${c.b.toFixed(4)})`; };
const cx = NUGGET.x.toFixed(2), cz = ((NUGGET.z0 + NUGGET.z1) / 2).toFixed(2);

const HEAD = /* glsl */`
uniform highp sampler2DArray uSurf; varying vec4 vS; varying vec2 vT;
float dGold = 0., dSheen = 0., dAA = .01;
float dFill(float d) { return 1. - smoothstep(-dAA, dAA, d); }
float dLine(float d, float w) { float ww = max(w, dAA * .8); return (1. - smoothstep(ww - dAA, ww + dAA, abs(d))) * min(1., w / ww * 1.25); }
vec3 dHash(vec2 p) { vec3 q = fract(vec3(p.xyx) * vec3(.1031, .1030, .0973)); q += dot(q, q.yxz + 33.33); return fract((q.xxy + q.yzz) * q.zyx); }
float dBloom(vec2 p, float R) {
  float a = atan(p.y, p.x + 1e-5), r = length(p) / R;
  float k = abs(fract(a / 6.28318 * 5. + .5) - .5) * 2.;
  float edge = mix(1., .4, smoothstep(.3, 1., k)) - .17 * (1. - smoothstep(0., .2, k));
  return (r - edge) * R;
}
vec3 deckColor(vec2 p) {
  vec2 dpx = dFdx(p), dpy = dFdy(p);
  float px = max(length(dpx), length(dpy));
  dAA = max(sqrt(length(dpx) * length(dpy)) * .9 + px * .15, .002);
  float near = 1. - smoothstep(.04, .22, px);
  vec4 n1 = texture2D(uNoise, p / 23.), n2 = texture2D(uNoise, p / 5.3 + .3), n3 = texture2D(uNoise, p / 1.7);
  vec3 stoneA = ${glc(0xc4b092)}, stoneB = ${glc(0xdac8a8)}, stoneC = ${glc(0xb4aa9e)}, ivory = ${glc(0xe6d6b8)};
  vec3 jade = ${glc(0x5f8f92)}, jadeD = ${glc(0x4a7684)}, rose = ${glc(0xd9a0a0)};
  float ax = abs(p.x);
  // running bond
  vec2 sz = vec2(1.5, 1.0), w = p + (n2.rg - .5) * .05;
  float row = floor(w.y / sz.y), x = w.x / sz.x + hdHash(vec2(row, 11.)) * 3.;
  vec3 id = dHash(vec2(floor(x), row));
  vec2 o = (vec2(fract(x), fract(w.y / sz.y)) - .5) * sz;
  vec2 dd = abs(o) - sz * .5 + .1;
  float e = .1 - (length(max(dd, 0.)) + min(max(dd.x, dd.y), 0.));
  vec3 c = mix(mix(stoneA, stoneB, id.x), ivory, id.z * .5);
  c = mix(c, stoneC, smoothstep(.7, 1., id.y) * .5);
  float slab = 1.;
  // jade runner
  float run = ax - .9;
  c = mix(c, mix(jade, stoneB, .5 + (id.y - .5) * .2), dFill(run) * .8);
  dGold = dLine(run, .03) * .9;
  // border of overlapping waves along both rails
  float y = ax - 3.35;
  if (y > -.1) {
    float cw = 1.1, cx1 = (fract(p.y / cw) - .5) * cw, cx2 = (fract(p.y / cw + .5) - .5) * cw;
    float s1 = length(vec2(cx1, y - .05)), s2 = length(vec2(cx2, y - .4));
    float front = dFill(s1 - .55), sc = mix(s2, s1, front);
    float rings = max(dLine(sc - .53, .022), max(dLine(sc - .36, .018), dLine(sc - .18, .018)));
    vec3 b = mix(jade, stoneC, .25 + (n1.g - .5) * .4);
    b = mix(b, mix(b, ivory, .3), front);
    b = mix(b, ivory, rings * .5);
    b = mix(mix(jadeD, stoneC, .25), b, step(.1, y) * step(y, .8));
    float m = dFill(-y);
    c = mix(c, b, m); slab = 1. - m; dSheen = .5 * m;
  }
  dGold = max(dGold, dLine(abs(y - .45) - .42, .04));
  // medallions: a blossom set in jade at the middle, smaller ones toward the ends
  float mz = clamp(floor(p.y / 18. + .5), -1., 1.) * 18.;
  float R0 = mz == 0. ? 2.3 : 1.5, k0 = R0 / 2.9;
  vec2 q = vec2(p.x, p.y - mz); float r = length(q);
  if (r < R0 + 1.1) {
    float qa = atan(q.y, q.x + 1e-5);
    if (r < R0) {
      slab = 0.; dSheen = .7;
      c = mix(jadeD, jade, smoothstep(.4, R0, r) * .7 + (n1.g - .5) * .6);
      float rays = abs(fract(qa / 6.28318 * 20.) - .5) * .314 * r;
      c = mix(c, jade * 1.25, dLine(rays, .012) * .35);
      float b = dBloom(q, R0 * .83);
      c *= 1. - .18 * (1. - smoothstep(0., .18, b));
      float k = abs(fract(qa / 6.28318 * 5. + .5) - .5) * 2.;
      vec3 pc = mix(rose, ${glc(0xeed8cc)}, smoothstep(.4 * k0, 1.9 * k0, r + (n2.g - .5) * .4));
      pc *= .95 + .08 * smoothstep(0., .6, k);
      c = mix(c, pc, dFill(b));
      float st = length(vec2((fract(qa / 6.28318 * 10.) - .5) * .628 * r, r - .78 * k0));
      dGold = max(max(dLine(b, .03), dLine(r - (R0 - .1), .06)), max(dFill(r - .3 * k0), dFill(st - .065 * k0)));
    } else {
      float L = 1.0 * k0 + .1, t = clamp((r - R0) / L, 0., 1.);
      float fk = abs(fract(qa / 6.28318 * 10. + .5) - .5) * 2.;
      float wid = .62 * pow(max(0., 1. - t), .8) * (.75 + .5 * smoothstep(0., .3, t));
      float lot = max((fk - wid) * (.314 * r), r - R0 - L);
      float inl = dFill(lot);
      c = mix(c, mix(mix(jade, stoneB, .35), mix(jade, ivory, .7), t), inl * .85);
      dGold = max(dGold * (1. - inl), dLine(lot, .02) * .85);
      slab = 1. - inl;
    }
  }
  c *= .95 + n1.r * .1 + (n2.g - .5) * .06 + (n3.a - .5) * .05 * near;
  c *= 1. - (1. - smoothstep(0., .12, e)) * .08 * slab * near;
  c = mix(c, ${glc(0x93816f)}, (1. - smoothstep(.012, .035 + dAA, e)) * slab * mix(.25, .55, near));
  c = mix(c, mix(${glc(0xc98a2c)}, ${glc(0xf2c458)}, .5 + (n2.g - .5)), dGold * .95);
  // fallen petals drifting against the rails
  if (near > 0.) {
    float dens = .02 + smoothstep(.5, .75, n1.g * .6 + n2.r * .4) * .3 + smoothstep(3., 4.4, ax) * .15 * n2.g;
    vec2 pp = p * 3.6, cell = floor(pp); vec3 h = dHash(cell);
    if (h.z < dens) {
      vec2 d = fract(pp) - .5 - (h.xy - .5) * .36;
      float an = h.x * 40.; d = mat2(cos(an), sin(an), -sin(an), cos(an)) * d / (.2 + .08 * fract(h.z * 31.));
      d.y *= 1.45 + .4 * d.x;
      float m = (1. - smoothstep(.85, 1.05, length(d))) * near;
      c = mix(c, mix(${glc(0xf0a0b8)}, ${glc(0xffdbe4)}, fract(h.y * 13.)), m * .92);
      dGold *= 1. - m;
    }
  }
  return c * mix(1., .8, smoothstep(4.1, 4.6, ax));
}`;

const FRAG = /* glsl */`
float fx = floor(vS.z + .5);
if (fx == ${DECK}.) {
  diffuseColor.rgb = deckColor(vHdW.xz - vec2(${cx}, ${cz}));
} else {
  vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
  float macro = texture2D(uNoise, vHdW.xz * .05 + vHdW.y * .04).r;
  diffuseColor.rgb *= mix(tx, vec3(1.), fx == 1. ? 1. : .25) * (.92 + macro * .16);
  if (fx == 0.) {
    float wet = 1. - smoothstep(.05, .6 + macro * .5, vHdW.y - (${WATER_Y.toFixed(2)}));
    diffuseColor.rgb = mix(diffuseColor.rgb, diffuseColor.rgb * vec3(.55, .66, .6), wet * .8);
  }
}`;

const OUTC = /* glsl */`
vec3 Vw = normalize(cameraPosition - vHdW);
vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
float ndv = max(dot(Nw, Vw), 0.);
if (fx == 1.) {
  vec3 R = reflect(-Vw, Nw);
  float band = R.y + (texture2D(uNoise, vHdW.xy * .08 + vHdW.z * .05).g - .5) * .5;
  vec3 alb = diffuseColor.rgb;
  vec3 lo = alb * vec3(.62, .40, .26), mid = alb * vec3(1.05, .95, .8), hi = mix(alb, vec3(1., .93, .7), .55) * 1.35;
  vec3 g = mix(lo, mid, smoothstep(-.55, -.05, band));
  g = mix(g, hi, smoothstep(.25, .6, band) * .8);
  g *= mix(.62, 1.08, hdLit);
  g = mix(g * vec3(.85, .8, 1.05), g, hdLit);
  float s = pow(max(dot(Nw, normalize(Vw + uSunDir)), 0.), 24.);
  g += vec3(1.3, 1.05, .6) * smoothstep(.35, .6, s) * .7 * hdShadow;
  g += alb * smoothstep(.55, .95, 1. - ndv) * .25;
  outgoingLight = mix(outgoingLight, g, .85);
} else if (fx == 3.) {
  outgoingLight = diffuseColor.rgb * (1.3 + 1.3 * ndv * ndv) * (.95 + .05 * sin(uTime * 6. + vHdW.x * 2.));
} else if (fx == 7. || fx == 8.) {
  float s = pow(max(dot(Nw, normalize(Vw + uSunDir)), 0.), fx == 7. ? 40. : 18.);
  outgoingLight += (diffuseColor.rgb * .5 + .35) * smoothstep(.3, .6, s) * .35 * hdShadow;
  outgoingLight += uSkyHorizon * pow(1. - ndv, 3.) * (fx == 8. ? .22 : .1);
} else if (fx == ${DECK}.) {
  float s = pow(max(dot(reflect(-Vw, Nw), uSunDir), 0.), 8.);
  float glint = smoothstep(.55, .7, texture2D(uNoise, vHdW.xz / 9. + Vw.xz * .3).g);
  outgoingLight += dGold * vec3(1., .74, .32) * (.1 + s * .7 + glint * .18) * mix(.35, 1., hdShadow);
  outgoingLight += uSkyHorizon * pow(1. - max(Vw.y, 0.), 4.) * (.02 + dSheen * .07);
}`;

let mat;
export function bridgeMesh(kit) {
  mat ||= toon({
    vertexColors: true, key: 'cape-bridge', soft: 0.18, ramp: 0.0, amb: 1.15, rim: 0.1, shade: 0xf2ecff,
    uniforms: { uSurf: { value: surfaceArray() } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;',
    vert: 'vS = aS; vT = uv;',
    fhead: HEAD, frag: FRAG, outc: OUTC,
  });
  const m = new THREE.Mesh(kit.geometry(), mat);
  m.castShadow = m.receiveShadow = true; m.matrixAutoUpdate = false; m.name = 'cape-bridge';
  return m;
}
