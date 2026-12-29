import * as THREE from 'three';
import { toon, U, GLSL } from '../../../shared.js';
import { surfaceArray } from '../../../town/tex.js';

// Surfaces for the cape. Geometry comes from the town Kit, so the town props work unchanged;
// extra finishes add polished gold, the inlaid bridge deck and the ground of the islets.
export const CFX = { gold: 7, deck: 8, ground: 9, ashlar: 10, beacon: 11 };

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
  float e = R.y + .10 * sin(R.x * 4. + R.z * 3.) + .05 * sin(W.y * 2.3 + W.x);
  vec3 deep = vec3(.36, .13, .015), mid = vec3(1.0, .52, .06), hi = vec3(1.6, 1.2, .45);
  vec3 env = mix(deep, mid, smoothstep(-.7, -.15, e));
  env = mix(env, deep * 1.6, (1. - smoothstep(.0, .1, abs(e - .02))) * .6);
  env = mix(env, hi, smoothstep(.10, .22, e) * (1. - smoothstep(.45, .8, e)));
  env = mix(env, mid * 1.1, smoothstep(.7, 1., e));
  // vertical glints so flat faces still shimmer as the camera moves
  float az = atan(R.z, R.x);
  env += hi * .35 * smoothstep(.75, .95, sin(az * 5. + W.y * .4));
  env *= mix(vec3(1.), alb / vec3(.9, .55, .1), .5);
  vec3 H = normalize(V + uSunDir);
  float nh = max(dot(N, H), 0.);
  float fr = 1. - max(dot(N, V), 0.);
  vec3 c = env * (.6 + .5 * lit) * mix(vec3(.72, .66, .82), vec3(1.), sh);
  c += vec3(1.4, 1.1, .65) * (smoothstep(.5, .7, pow(nh, 48.)) * 1.1 + pow(nh, 8.) * .2) * sh;
  c += vec3(1., .65, .25) * fr * fr * .35;
  float s = fract((W.x * .5 + W.z + W.y * 1.5) * .035 - uTime * .07);
  c += vec3(1., .8, .45) * (1. - smoothstep(0., .025, abs(s - .5))) * .4 * (.4 + .6 * sh);
  return c;
}
// Sun medallion inlay. Returns (gold, blue).
vec2 capeMedal(vec2 q, float r, float aa) {
  float d = length(q) / r, a = aa / r;
  if (d > 1.1) return vec2(0.);
  float an = atan(q.y, q.x);
  float blue = 1. - smoothstep(.94 - a, .94 + a, d);
  float g = cLine(d - .95, .04, a) + cLine(d - .82, .014, a);
  float k = fract(an / 6.2832 * 8.);
  float ray = abs(k - .5) * 2.;
  float ray2 = 1. - ray;
  float star = max(mix(.78, .16, sqrt(ray)), mix(.56, .16, sqrt(ray2)));
  g = max(g, 1. - smoothstep(star - a, star + a, d));
  float core = 1. - smoothstep(.2 - a, .2 + a, d);
  g = mix(g, 0., core);
  g = max(g, 1. - smoothstep(.13 - a, .13 + a, d));
  g = max(g, cLine(d - .6, .008, a));
  g = max(g, cLine(d - .885, .012, a) * step(.5, fract(an / 6.2832 * 32.)));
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
    float far = 1. - smoothstep(.06, .22, aa);
    vec2 cell = vec2(1.3, .9);
    float row = floor(p.y / cell.y);
    float rh = hdHash(vec2(row, 3.1));
    cell.x *= .8 + .5 * rh;
    vec2 q = vec2(p.x / cell.x + rh * 7., p.y / cell.y);
    vec2 id = floor(q), f = fract(q);
    float h = hdHash(id + 17.), h2 = hdHash(id + 41.);
    vec2 e = min(f, 1. - f) * cell;
    float edge = min(e.x, e.y);
    vec3 stone = mix(vec3(.58, .45, .32), vec3(.72, .59, .43), h);
    stone = mix(stone, vec3(.55, .50, .46), step(.82, h2) * .6);
    stone *= tx;
    float joint = 1. - smoothstep(.01, .035 + aa, edge);
    stone *= mix(1., .66, joint * (.3 + .7 * far));
    stone *= .93 + .1 * smoothstep(0., .15, edge) + (f.y - .5) * .05;
    float border = smoothstep(3.6 - aa, 3.6 + aa, ax);
    stone = mix(stone, vec3(.40, .33, .30) * tx * (.9 + .2 * h), border);
    // runner of glazed tile down the middle
    float run = 1. - smoothstep(1.05 - aa, 1.05 + aa, ax);
    vec2 dq = vec2(p.x + p.y, p.x - p.y) * 1.35;
    vec2 df = abs(fract(dq) - .5);
    float dh = hdHash(floor(dq) + 5.);
    vec3 tile = mix(vec3(.045, .13, .32), vec3(.07, .20, .44), dh) * (.9 + .15 * tx.r);
    tile *= 1. - .25 * smoothstep(.45, .5, max(df.x, df.y)) * far;
    vec3 c = mix(stone, tile, run);
    float g = max(cLine(ax - 1.1, .06, aa), max(cLine(ax - 1.32, .02, aa), cLine(ax - 3.6, .04, aa)));
    // small gold lozenges along the runner
    vec2 lq = vec2(p.x, mod(p.y, 1.5) - .75);
    float lz = abs(lq.x) + abs(lq.y);
    g = max(g, (1. - smoothstep(.2 - aa, .2 + aa, lz)) * .9);
    float band = abs(mod(p.y, 9.) - 4.5);
    g = max(g, cLine(band, .04, aa) * step(1.3, ax) * step(ax, 3.6) * step(abs(p.y), 24.));
    float mz = clamp(floor(p.y / 9. + .5), -2., 2.) * 9.;
    float mr = mz == 0. ? 2.8 : 1.8;
    vec2 mq = vec2(p.x, p.y - mz);
    float md = length(mq) / mr;
    if (md < 1.25) {
      vec2 m = capeMedal(mq, mr, aa);
      float halo = 1. - smoothstep(1.18 - aa / mr, 1.18 + aa / mr, md);
      float seg = hdHash(vec2(floor(atan(mq.y, mq.x) * 4.), 9.));
      c = mix(c, vec3(.70, .58, .44) * (.9 + .15 * seg) * tx, halo);
      c = mix(c, mix(vec3(.03, .09, .28), vec3(.06, .18, .42), smoothstep(.3, .9, md)) * (.9 + .2 * tx.r), m.y);
      g = md < 1.18 ? m.x : g;
    }
    c *= .92 + macro * .16;
    c *= mix(1., .72, smoothstep(3.8, 4.5, ax));
    diffuseColor.rgb = c;
    cGold = clamp(g, 0., 1.);
    cGoldAlb = vec3(.9, .55, .1);
  } else if (fx == 9.) {
    // islet ground: vT.x = grass weight, vT.y = wetness
    float n1 = texture2D(uNoise, vHdW.xz * .07).r, n2 = texture2D(uNoise, vHdW.xz * .23).g, n3 = texture2D(uNoise, vHdW.xz * .6).a;
    float gw = smoothstep(.40, .58, vT.x + (n1 - .5) * .8 + (n2 - .5) * .3);
    vec3 sand = mix(vec3(.66, .52, .33), vec3(.80, .66, .44), n2 * .7 + n3 * .3);
    sand = mix(sand, sand * vec3(.6, .58, .62), smoothstep(.1, .9, vT.y));
    vec3 grass = mix(vec3(.08, .24, .05), vec3(.22, .40, .07), smoothstep(.2, .85, n1 * .6 + n2 * .3 + n3 * .25));
    diffuseColor.rgb = mix(sand, grass, gw) * diffuseColor.rgb;
  } else if (fx == 10.) {
    // dressed ashlar laid out in world meters
    vec3 an = transformDirectionByInverseViewMatrix(normalize(vNormal), viewMatrix);
    vec2 tg = normalize(vec2(-an.z, an.x) + 1e-4);
    vec2 wq = abs(an.y) > .8 ? vHdW.xz : vec2(dot(vHdW.xz, tg), vHdW.y);
    vec2 cell = vec2(1.1, .55);
    float row = floor(wq.y / cell.y);
    vec2 q = vec2(wq.x / cell.x + mod(row, 2.) * .5 + hdHash(vec2(row, 1.)) * .2, wq.y / cell.y);
    vec2 f = fract(q), e = min(f, 1. - f) * cell;
    float aa = clamp(fwidth(wq.x) + fwidth(wq.y), .003, .2);
    float far = 1. - smoothstep(.04, .15, aa);
    float h = hdHash(floor(q) + 3.);
    float edge = min(e.x, e.y);
    float j = (1. - smoothstep(.008, .03 + aa, edge)) * far;
    float bev = mix(1., .9 + .12 * smoothstep(0., .1, edge) + (f.y - .5) * .06, far);
    diffuseColor.rgb *= tx * (.92 + .14 * h) * bev * mix(1., .74, j) * (.94 + macro * .12);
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
  vec3 hot = diffuseColor.rgb * vec3(1., 1.25, 1.5) + vec3(.12, .1, .06);
  outgoingLight = mix(diffuseColor.rgb * 1.3, hot * 2.6, smoothstep(.3, 1., c)) * (.94 + .06 * sin(uTime * 7. + vHdW.x * 3. + vHdW.z));
} else if (fx == 5.) {
  outgoingLight += diffuseColor.rgb * uSunCol * .12 * hdShadow * max(dot(Vw, -uSunDir) * .5 + .5, 0.);
} else if (fx == 7.) {
  outgoingLight = capeGold(cGoldAlb, Nw, Vw, vHdW, hdLit, hdShadow);
} else if (fx == 8.) {
  if (cGold > 0.) {
    vec3 wob = normalize(Nw + vec3(texture2D(uNoise, vHdW.xz * .12).rg - .5, 0.).xzy * .7);
    vec3 gc = capeGold(cGoldAlb, wob, Vw, vHdW, hdLit, hdShadow);
    gc = mix(gc, vec3(.95, .55, .12) * (.5 + .55 * hdLit), .4);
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
