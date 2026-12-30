import * as THREE from 'three';
import { toon } from '../../../../../hd/shared.js';
import { surfaceArray } from '../../../../../hd/town/tex.js';
import { CFX } from '../../../../../hd/world/civic/mat.js';

// Surface for the town's own stonework. Accepts the town and civic effects and adds a few for dusk.
export const M = {
  ...CFX,
  pane: 20, // softly lit window, uv 0..1; colour sets the light
  emit: 21, // plain emissive at the vertex colour
  dark: 22, // unlit recess
  ashlar: 23, // coursed masonry drawn in the shader
  tile: 24, // roof tiles drawn in the shader, uv in metres
  soul: 25, // breathing spirit light, uv.y 0..1 up a flame
};

const WIND = /* glsl */`
if (aS.y > 0.) {
  vec3 wp = (modelMatrix * vec4(transformed, 1.)).xyz;
  float g = hdGust(wp.xz);
  float ph = aS.w * 6.283 + wp.x * .7 + wp.z * .5;
  float fl = sin(uTime * 2.3 + ph) * .5 + sin(uTime * 4.1 + ph * 1.7 + wp.y * 3.) * .25;
  float amp = aS.y * (.4 + g * .9);
  transformed.xz += uWind.xy * amp * (.5 + fl * .6 + g * .5) + vec2(-uWind.y, uWind.x) * amp * .35 * sin(uTime * 3.1 + ph + wp.y * 4.);
  transformed.y += amp * (.15 + .15 * fl);
}`;

const HEAD = /* glsl */`
uniform highp sampler2DArray uSurf; uniform vec4 uLav; varying vec4 vS; varying vec2 vT;
float lavCourse(vec2 q, vec2 sz, out float h){
  vec2 g = q / sz; float row = floor(g.y); g.x += mod(row, 2.) * .5 + hdHash(vec2(row, 3.)) * .3;
  vec2 id = floor(g), f = fract(g); h = hdHash(id + 11.);
  vec2 e = min(f, 1. - f) * sz; return min(e.x, e.y);
}`;

const FRAG = /* glsl */`
  float fx = floor(vS.z + .5);
  vec3 alb = diffuseColor.rgb;
  vec3 tx = texture(uSurf, vec3(vT, floor(vS.x + .5))).rgb * 1.25;
  float macro = texture2D(uNoise, vHdW.xz * .045 + vHdW.y * .03).r;
  diffuseColor.rgb *= tx * (.92 + macro * .16);
  if (fx == 23.) {
    float h, d = lavCourse(vT, vec2(1.5, .72), h), aa = length(fwidth(vT));
    float fade = 1. - smoothstep(.08, .3, aa);
    diffuseColor.rgb *= mix(1., (.9 + h * .18) * mix(.72, 1., smoothstep(.0, .05 + aa, d)), fade);
  } else if (fx == 24.) {
    float h, d = lavCourse(vT, vec2(.8, .6), h), aa = length(fwidth(vT));
    float fade = 1. - smoothstep(.06, .25, aa), f = fract(vT.y / .6);
    diffuseColor.rgb *= mix(1., (.88 + h * .22) * mix(1.12, .7, f) * mix(.7, 1., smoothstep(0., .04 + aa, d)), fade);
  }
`;

const OUT = /* glsl */`
  vec3 Vw = normalize(cameraPosition - vHdW);
  vec3 Nw = transformDirectionByInverseViewMatrix(normal, viewMatrix);
  float fr = 1. - max(dot(Nw, Vw), 0.);
  float glowK = 0.;
  if (fx == 1. || fx == 7.) {
    float s = pow(max(dot(Nw, normalize(Vw + uSunDir)), 0.), fx == 1. ? 36. : 18.);
    outgoingLight += (diffuseColor.rgb * .7 + .3) * smoothstep(.3, .65, s) * (fx == 1. ? .5 : .3) * hdShadow + (diffuseColor.rgb * .6 + uSkyHorizon * .2) * fr * fr * .35;
  } else if (fx == 2.) {
    outgoingLight = mix(vec3(.03, .03, .08), vec3(.16, .13, .3), smoothstep(-.1, 1.1, vT.y)) + uSkyHorizon * fr * fr * .25;
  } else if (fx == 6.) {
    vec2 c = (vT - vec2(.5, .42)) * vec2(1.3, 1.1);
    outgoingLight = mix(vec3(.55, .26, .10), vec3(1.75, 1.15, .5), 1. - smoothstep(.05, .75, length(c)));
    glowK = 1.;
  } else if (fx == 3.) {
    float c = 1. - fr;
    outgoingLight = alb * (1.4 + 1.3 * c * c) * (.95 + .05 * sin(uTime * 7. + vHdW.x * 3.));
    glowK = 1.;
  } else if (fx == 5.) {
    outgoingLight += diffuseColor.rgb * uSunCol * .12 * hdShadow;
  } else if (fx == 8.) {
    vec2 p = vHdW.xz;
    float a = texture2D(uNoise, p * .22 + vec2(uTime * .03, uTime * .02)).b, b = texture2D(uNoise, p * .29 - vec2(uTime * .025, -uTime * .035)).b;
    float caus = smoothstep(.55, .95, 1. - min(a, b) * 1.6);
    outgoingLight = mix(alb * (.8 + .3 * hdLit) + caus * alb * .8, uSkyHorizon * .8, fr * fr * fr * .45);
  } else if (fx == 10.) {
    vec2 c = (vT - vec2(.5, .6)) * vec2(1., 1.2);
    outgoingLight = alb * (.62 + .55 * (1. - smoothstep(.1, .9, length(c))));
    glowK = 1.;
  } else if (fx == 11.) {
    outgoingLight = alb * 1.55 + outgoingLight * .25; glowK = 1.;
  } else if (fx == 14.) {
    float c = 1. - fr;
    outgoingLight = alb * (1.2 + 1. * c * c) * (.85 + .25 * sin(uTime * 2. + vS.w * 6.283)); glowK = 1.;
  } else if (fx == 20.) {
    vec2 c = (vT - vec2(.5, .35)) * vec2(1.5, 1.1);
    float w = 1. - smoothstep(.0, .95, length(c));
    float fl = .92 + .08 * sin(uTime * 1.3 + vS.w * 40.) + .03 * sin(uTime * 6. + vS.w * 17.);
    outgoingLight = alb * (.45 + 1.25 * w * w + .25 * w) * fl * uLav.y;
    glowK = 1.;
  } else if (fx == 21.) {
    outgoingLight = alb * uLav.y; glowK = 1.;
  } else if (fx == 22.) {
    outgoingLight = alb;
  } else if (fx == 25.) {
    float n = texture2D(uNoise, vec2(vHdW.x * .5 + vHdW.z * .4, vHdW.y * .5 - uTime * .7)).r;
    float c = 1. - fr;
    outgoingLight = mix(alb, vec3(1.6, 1.5, 1.8) * (.5 + alb * .6), c * c * (1. - vT.y * .7)) * (1.1 + .6 * n) * (.9 + .15 * sin(uTime * 2.2 + vS.w * 6.283)) * uLav.y;
    glowK = 1.;
  }
  // uLav.x: share of the scene fog this surface takes; uLav.z: extra sky fill on the upper reaches
  outgoingLight += diffuseColor.rgb * uAmbSky * uLav.z * smoothstep(8., 50., vHdW.y) * (1. - glowK);
  if (uLav.x < 1.) {
    vec3 v = vHdW - cameraPosition; float d = length(v);
    float f = (1. - exp(-d * uFogDensity * 1.1)) * uLav.x * mix(1., .6, smoothstep(5., 55., vHdW.y)) * mix(1., .55, glowK);
    float s = pow(max(dot(v / max(d, 1e-3), uSunDir), 0.), 6.);
    outgoingLight = mix(outgoingLight, uFogCol + uSunCol * s * .25, f);
  }
`;

/** o.fog < 1 thins the fog; o.fill adds sky light high up. The returned material exposes uLav. */
export function lavMat(key = 'lav-solid', o = {}) {
  const own = o.fog !== undefined && o.fog < 1;
  return toon({
    vertexColors: true, key, soft: 0.18, ramp: 0.02, amb: 1.15, rim: 0.14, fog: !own, side: o.side ?? THREE.FrontSide,
    uniforms: { uSurf: { value: surfaceArray() }, uLav: { value: new THREE.Vector4(own ? o.fog : 1, 1, o.fill || 0, 0) } },
    vhead: 'attribute vec4 aS; varying vec4 vS; varying vec2 vT;', vert: `vS = aS; vT = uv;\n${WIND}`,
    fhead: HEAD, frag: FRAG, outc: OUT,
  });
}

let shared;
export const solidMat = () => (shared ||= lavMat());

export function solid(K, mat = solidMat(), { cast = true, name = 'lav-solid' } = {}) {
  const m = new THREE.Mesh(K.geometry(), mat);
  m.castShadow = cast; m.receiveShadow = true; m.name = name;
  return m;
}
