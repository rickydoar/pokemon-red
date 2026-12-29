import * as THREE from 'three';
import { toon, U, GLSL } from '../../../shared.js';
import { surfaceArray } from '../../../town/tex.js';

// Surfaces for the cape. Geometry comes from the town Kit, so the town props work unchanged;
// extra finishes add polished gold, dressed stone and the ground of the islets.
export const CFX = { gold: 7, ground: 9, ashlar: 10, beacon: 11 };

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
uniform highp sampler2DArray uSurf;
varying vec4 vS; varying vec2 vT;
// Painted gold, matching the gilding of Nugget Bridge.
vec3 capeGold(vec3 base, vec3 alb, vec3 N, vec3 V, vec3 W, float lit, float sh) {
  vec3 R = reflect(-V, N);
  float band = R.y + (texture2D(uNoise, W.xy * .08 + W.z * .05).g - .5) * .5;
  vec3 lo = alb * vec3(.62, .40, .26), mid = alb * vec3(1.05, .95, .8), hi = mix(alb, vec3(1., .93, .7), .55) * 1.35;
  vec3 g = mix(lo, mid, smoothstep(-.55, -.05, band));
  g = mix(g, hi, smoothstep(.25, .6, band) * .8);
  g *= mix(.62, 1.08, lit);
  g = mix(g * vec3(.85, .8, 1.05), g, lit);
  float s = pow(max(dot(N, normalize(V + uSunDir)), 0.), 24.);
  g += vec3(1.3, 1.05, .6) * smoothstep(.35, .6, s) * .7 * sh;
  g += alb * smoothstep(.55, .95, 1. - max(dot(N, V), 0.)) * .25;
  return mix(base, g, .85);
}
`;

const FRAG = /* glsl */`
float fx = floor(vS.z + .5);
{
  vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
  float macro = texture2D(uNoise, vHdW.xz * .045 + vHdW.y * .03).r;
  if (fx == 9.) {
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
  } else if (fx != 7.) {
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
  outgoingLight = capeGold(outgoingLight, diffuseColor.rgb, Nw, Vw, vHdW, hdLit, hdShadow);
} else if (fx == 11.) {
  float c = max(dot(Nw, Vw), 0.);
  float pulse = .75 + .25 * sin(uTime * 1.6);
  outgoingLight = diffuseColor.rgb * (2. + 3. * c * c) * pulse;
}
`;

let solid, cloth, depth;
function make(key, extra) {
  return toon({
    vertexColors: true, key, soft: 0.16, ramp: 0.02, amb: 1.12, rim: 0.12,
    uniforms: { uSurf: { value: surfaceArray() } },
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
