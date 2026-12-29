import * as THREE from 'three';
import { toon, U, GLSL } from '../../../shared.js';
import { surfaceArray } from '../../../town/tex.js';

// Surfaces for the cape. Geometry comes from the town Kit, so the town props work unchanged;
// extra finishes add polished gold, the inlaid bridge deck and the ground of the islets.
export const CFX = { gold: 7, deck: 8, ground: 9, rock: 10, beacon: 11 };

// aM: xyz = pivot of a floating body, w = bob amplitude (0 = fixed).
const MOTION = /* glsl */`
if (aS.y > 0.) {
  vec3 wp = (modelMatrix * vec4(transformed, 1.)).xyz;
  float g = hdGust(wp.xz);
  float ph = aS.w * 6.283 + wp.x * .7 + wp.z * .5;
  float fl = sin(uTime * 3.1 + ph) * .5 + sin(uTime * 5.3 + ph * 1.7 + wp.y * 3.) * .25;
  float amp = aS.y * (.35 + g * .9);
  vec2 d = uWind.xy;
  vec3 off = vec3(d.x, 0., d.y) * amp * (.55 + fl * .6 + g * .5);
  off.xz += vec2(-d.y, d.x) * amp * .35 * sin(uTime * 4.1 + ph + wp.y * 4.);
  off.y = amp * (.18 + .15 * fl);
  transformed += (vec4(off, 0.) * modelMatrix).xyz;
}
if (aM.w > 0.) {
  vec3 r = transformed - aM.xyz;
  float ph = aM.x * .37 + aM.z * .61;
  float k = aM.w;
  vec2 tl = vec2(sin(uTime * 1.3 + ph), cos(uTime * 1.05 + ph * 1.7)) * k * .7;
  r.y += dot(r.xz, tl);
  r.xz -= tl * r.y;
  transformed = aM.xyz + r + vec3(0., sin(uTime * 1.2 + ph) * k, 0.);
}`;

const FHEAD = /* glsl */`
uniform highp sampler2DArray uSurf; uniform vec4 uDeck;
varying vec4 vS; varying vec2 vT;
float cLine(float d, float w, float aa) { return 1. - smoothstep(w - aa, w + aa, abs(d)); }
// Stylized polished gold: a painted environment reflected in the surface.
vec3 capeGold(vec3 alb, vec3 N, vec3 V, vec3 W, float lit, float sh) {
  vec3 R = reflect(-V, N);
  float e = R.y + .12 * sin(R.x * 3. + R.z * 2.);
  vec3 deep = vec3(.42, .16, .02), mid = vec3(.95, .52, .08), hi = vec3(1.35, 1.0, .38);
  vec3 env = mix(deep, mid, smoothstep(-.55, -.05, e));
  env = mix(env, hi, smoothstep(.12, .3, e) * (1. - smoothstep(.55, .9, e)) );
  env = mix(env, deep * 1.3, (1. - smoothstep(.0, .09, abs(e + .12))) * .55);
  env *= mix(vec3(1.), alb / vec3(.9, .55, .1), .5);
  vec3 H = normalize(V + uSunDir);
  float nh = max(dot(N, H), 0.);
  float fr = 1. - max(dot(N, V), 0.);
  vec3 c = env * (.62 + .5 * lit) * mix(vec3(.78, .72, .86), vec3(1.), sh);
  c += vec3(1.3, 1.05, .6) * (smoothstep(.55, .7, pow(nh, 40.)) * .9 + pow(nh, 8.) * .18) * sh;
  c += vec3(1., .7, .3) * fr * fr * .3;
  // slow travelling sheen
  float s = fract((W.x * .5 + W.z + W.y * 1.5) * .035 - uTime * .07);
  c += vec3(1., .8, .45) * (1. - smoothstep(0., .025, abs(s - .5))) * .35 * (.4 + .6 * sh);
  return c;
}
// Sun medallion inlay. Returns (gold, blue).
vec2 capeMedal(vec2 q, float r, float aa) {
  float d = length(q) / r, a = aa / r;
  if (d > 1.1) return vec2(0.);
  float an = atan(q.y, q.x);
  float blue = 1. - smoothstep(.94 - a, .94 + a, d);
  float g = cLine(d - .95, .045, a) + cLine(d - .80, .018, a);
  float ray = abs(fract(an / 6.2832 * 12.) - .5) * 2.;
  float star = mix(.74, .42, ray);
  g = max(g, 1. - smoothstep(star - a, star + a, d));
  float core = 1. - smoothstep(.30 - a, .30 + a, d);
  g = mix(g, 0., core);
  g = max(g, 1. - smoothstep(.17 - a, .17 + a, d));
  float dots = length(vec2((fract(an / 6.2832 * 12. + .5) - .5) * .45, d - .66));
  g = max(g, 1. - smoothstep(.03 - a, .03 + a, dots));
  return vec2(clamp(g, 0., 1.), blue);
}
`;

const FRAG = /* glsl */`
float fx = floor(vS.z + .5);
float cGold = fx == 7. ? 1. : 0.;
vec3 cGoldAlb = diffuseColor.rgb;
{
  vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
  float macro = texture2D(uNoise, vHdW.xz * .045 + vHdW.y * .03).r;
  if (fx == 8.) {
    // deck paving, laid out in meters from the bridge center
    vec2 p = vHdW.xz - uDeck.xy;
    float ax = abs(p.x);
    float aa = clamp(fwidth(p.x) + fwidth(p.y), .004, .25) * .7;
    vec2 cell = vec2(1.1, .75);
    float row = floor(p.y / cell.y);
    vec2 q = vec2(p.x / cell.x + mod(row, 2.) * .5 + .25, p.y / cell.y);
    vec2 id = floor(q), f = fract(q);
    float h = hdHash(id + 17.);
    vec2 e = min(f, 1. - f) * cell;
    float edge = min(e.x, e.y);
    vec3 stone = mix(vec3(.62, .50, .36), vec3(.78, .66, .50), h) * tx;
    float joint = 1. - smoothstep(.012, .03 + aa, edge);
    stone *= mix(1., .62, joint * (1. - smoothstep(.08, .25, aa) * .7));
    stone *= .94 + .1 * smoothstep(0., .12, edge);
    // border course
    float border = smoothstep(3.55 - aa, 3.55 + aa, ax);
    stone = mix(stone, vec3(.42, .36, .34) * tx * (.9 + .2 * h), border);
    // runner of blue tile down the middle
    float run = 1. - smoothstep(1.25 - aa, 1.25 + aa, ax);
    vec2 dq = vec2(p.x + p.y, p.x - p.y) * 1.6;
    vec2 df = abs(fract(dq) - .5);
    float dh = hdHash(floor(dq) + 5.);
    vec3 tile = mix(vec3(.05, .17, .40), vec3(.08, .27, .55), dh) * (.9 + .15 * tx.r);
    tile *= 1. - .3 * smoothstep(.44, .5, max(df.x, df.y)) * (1. - smoothstep(.05, .2, aa));
    float dia = 1. - smoothstep(.12, .16 + aa, max(df.x, df.y));
    tile = mix(tile, vec3(.55, .62, .7), dia * .5 * step(.5, mod(floor(dq.x) + floor(dq.y), 2.)));
    vec3 c = mix(stone, tile, run);
    float g = cLine(ax - 1.3, .07, aa) + cLine(ax - 1.55, .025, aa) + cLine(ax - 3.55, .05, aa);
    // cross bands between the challengers
    float band = mod(p.y + 4.5, 9.) - 4.5;
    g = max(g, cLine(abs(band) - 4.5, .05, aa) * step(1.3, ax) * step(ax, 3.55) * step(abs(p.y), 24.));
    float mz = clamp(floor(p.y / 9. + .5), -2., 2.) * 9.;
    vec2 m = capeMedal(vec2(p.x, p.y - mz), mz == 0. ? 3.0 : 2.0, aa);
    float md = length(vec2(p.x, p.y - mz)) / (mz == 0. ? 3.0 : 2.0);
    if (md < 1.) { c = mix(c, vec3(.04, .13, .36) * (.9 + .2 * tx.r), m.y); g = m.x; }
    else g = max(g, m.x);
    c *= .94 + macro * .12;
    c *= mix(1., .7, smoothstep(3.7, 4.5, ax));
    diffuseColor.rgb = c;
    cGold = clamp(g, 0., 1.);
    cGoldAlb = vec3(.9, .55, .1);
  } else if (fx == 9.) {
    // islet ground: vT.x = grass weight, vT.y = wetness
    float n1 = texture2D(uNoise, vHdW.xz * .09).r, n2 = texture2D(uNoise, vHdW.xz * .31).g;
    float gw = smoothstep(.42, .55, vT.x + (n1 - .5) * .7 + (n2 - .5) * .2);
    vec3 sand = mix(vec3(.72, .56, .34), vec3(.84, .70, .46), n2);
    sand = mix(sand, sand * vec3(.62, .6, .62), smoothstep(.2, .8, vT.y));
    vec3 grass = mix(vec3(.09, .27, .05), vec3(.24, .44, .07), smoothstep(.25, .8, n1 * .7 + n2 * .4));
    diffuseColor.rgb = mix(sand, grass, gw) * diffuseColor.rgb;
  } else if (fx == 10.) {
    float n1 = texture2D(uNoise, vec2((vHdW.x + vHdW.z) * .06, vHdW.y * .22)).r;
    float n2 = texture2D(uNoise, vHdW.xz * .2 + vHdW.y * .13).g;
    diffuseColor.rgb *= (.82 + .3 * n1) * (.92 + .16 * n2);
    float gw = smoothstep(.45, .6, vT.x + (n2 - .5) * .5);
    diffuseColor.rgb = mix(diffuseColor.rgb, mix(vec3(.09, .27, .05), vec3(.24, .44, .07), n1), gw);
  } else if (fx == 7.) {
    cGoldAlb = diffuseColor.rgb;
  } else {
    diffuseColor.rgb *= tx * (.93 + macro * .14);
  }
}
`;

const OUTC = /* glsl */`
vec3 Vw = normalize(cameraPosition - vHdW);
vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
if (fx == 1.) {
  vec3 H = normalize(Vw + uSunDir);
  float s = pow(max(dot(Nw, H), 0.), 36.);
  float fr = 1. - max(dot(Nw, Vw), 0.);
  outgoingLight += (diffuseColor.rgb * .7 + .3) * smoothstep(.3, .6, s) * .55 * hdShadow + diffuseColor.rgb * fr * fr * .35;
} else if (fx == 2. || fx == 6.) {
  vec2 q = vT;
  float fr = 1. - max(dot(Nw, Vw), 0.);
  vec3 sky = mix(vec3(.07, .13, .26), vec3(.30, .52, .78), smoothstep(-.1, 1.1, q.y));
  sky = mix(sky, uSkyHorizon * .8, fr * .5);
  float dgl = fract((q.x * .8 + q.y + (Vw.x + Vw.z) * .25) * .9);
  float gl = smoothstep(.5, .53, dgl) * (1. - smoothstep(.62, .65, dgl));
  vec3 gcol = sky * (.75 + .4 * hdLit) + gl * vec3(.10, .13, .16) * smoothstep(.1, .6, q.y);
  if (fx == 6.) {
    float w = 1. - smoothstep(.05, .75, length((q - vec2(.5, .42)) * vec2(1.3, 1.1)));
    gcol = mix(mix(vec3(.55, .26, .10), vec3(1.75, 1.15, .5), w), gcol, .12 + fr * .3) + gl * .12;
  }
  outgoingLight = gcol * mix(vec3(1.), diffuseColor.rgb, .35);
} else if (fx == 3.) {
  float c = max(dot(Nw, Vw), 0.);
  outgoingLight = diffuseColor.rgb * (1.5 + 1.6 * c * c) * (.95 + .05 * sin(uTime * 7. + vHdW.x * 3.));
} else if (fx == 5.) {
  outgoingLight += diffuseColor.rgb * uSunCol * .12 * hdShadow * max(dot(Vw, -uSunDir) * .5 + .5, 0.);
} else if (fx == 7.) {
  outgoingLight = capeGold(cGoldAlb, Nw, Vw, vHdW, hdLit, hdShadow);
} else if (fx == 8.) {
  if (cGold > 0.) {
    vec3 wob = normalize(Nw + vec3(texture2D(uNoise, vHdW.xz * .15).rg - .5, 0.).xzy * .5);
    vec3 gc = capeGold(cGoldAlb, wob, Vw, vHdW, hdLit, hdShadow);
    gc = mix(gc, vec3(1.05, .62, .12) * (.55 + .5 * hdLit), .45);
    outgoingLight = mix(outgoingLight, gc, cGold);
  }
} else if (fx == 11.) {
  float c = max(dot(Nw, Vw), 0.);
  float pulse = .75 + .25 * sin(uTime * 1.6);
  outgoingLight = diffuseColor.rgb * (2. + 3. * c * c) * pulse;
}
`;

let solid, cloth, depth;
const deckU = { value: new THREE.Vector4(292, -270, 4.5, 27) };
export function setDeck(x, z, hw, hl) { deckU.value.set(x, z, hw, hl); }

function make(key, extra) {
  return toon({
    vertexColors: true, key, soft: 0.16, ramp: 0.02, amb: 1.12, rim: 0.12,
    uniforms: { uSurf: { value: surfaceArray() }, uDeck: deckU },
    vhead: 'attribute vec4 aS; attribute vec4 aM; varying vec4 vS; varying vec2 vT;',
    vert: `vS = aS; vT = uv;\n${MOTION}`,
    fhead: FHEAD, frag: FRAG, outc: OUTC,
    ...extra,
  });
}
export const solidMat = () => (solid ||= make('cape-solid', {}));
export const sailMat = () => (cloth ||= make('cape-sail', { side: THREE.DoubleSide, trans: 0.7, soft: 0.3, amb: 1.2 }));

export function motionDepth() {
  if (depth) return depth;
  depth = new THREE.MeshDepthMaterial({ depthPacking: THREE.RGBADepthPacking });
  depth.customProgramCacheKey = () => 'cape-depth';
  depth.onBeforeCompile = (s) => {
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>\n${GLSL}\nattribute vec4 aS; attribute vec4 aM;`).replace('#include <begin_vertex>', `#include <begin_vertex>\n${MOTION}`);
  };
  return depth;
}
