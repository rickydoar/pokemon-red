import * as THREE from 'three';
import { toon, shader } from '../../hd/shared.js';
import { PALETTES, SHEET, atlas } from './tiles.js';
import { C, H } from './shape.js';

const f = (v) => (+v).toFixed(5);
const STATE_W = 256;

const VHEAD = /* glsl */`
attribute vec2 aInfo; // surface kind, block
uniform sampler2D uState; // per block: tile shift, glow, tear
varying float vKind; varying vec4 vState; varying vec2 vTile; varying vec3 vN0;
`;
const VERT = /* glsl */`
vKind = aInfo.x; vTile = uv; vN0 = normal;
vState = texelFetch(uState, ivec2(int(aInfo.y + .5), 0), 0);
`;

const FHEAD = /* glsl */`
varying float vKind; varying vec4 vState; varying vec2 vTile; varying vec3 vN0;
uniform sampler2D uAtlas;
// Named uEye and uFace so that tools which copy a kit creature's pose carry this state too.
uniform vec4 uEye;   // tick, scan position, drain, seed
uniform vec4 uFace;  // seam open, tear, glow
uniform vec4 uFlash;
uniform vec3 uTearA, uTearB, uCore, uVoid, uGlowC;
float gGlow = 0.;
const float PIX = ${f(C / 8)};
const float TILE = ${f(1 / SHEET)};

float h1(float n) { return fract(sin(n * 91.345 + uEye.w) * 47453.5453); }
vec3 sheet(vec2 t, vec2 dx, vec2 dy) { return textureGrad(uAtlas, t, dx, dy).rgb; }
`;

const FRAG = /* glsl */`{
  float kind = floor(vKind + .5), tick = uEye.x;
  vec2 dx = dFdx(vTile), dy = dFdy(vTile);
  float sh = floor(vState.r * 255. + .5);
  // Shifts up to 8 slide along the diagonal runs; higher ones borrow an unrelated tile.
  vec2 t = vTile + (sh < .5 ? vec2(0.) : sh < 8.5 ? vec2(1., 1.) * (mod(sh, 2.) * 2. - 1.) * (1. + step(4.5, sh)) : vec2(mod(sh, 3.) - 1., 1. - 2. * mod(sh, 2.))) * TILE;
  vec3 col = vec3(0.);
  // Thin bands of torn scanlines run through the whole body.
  float band = floor(vHdL.y / PIX);
  float tear = clamp(uFace.y + vState.b, 0., 1.5);
  float grp = floor(band / 2.);
  float torn = step(1. - tear * .2, h1(grp * 1.37 + tick * 7.1));
  if (kind < 1.5) {
    t.x += torn * (floor(h1(grp + tick) * 8.) - 4.) * TILE / 8.;
    col = sheet(t, dx, dy);
    if (kind > .5) col = col * 1.12 + .02;
    else if (tear > .2 || torn > .5) {
      float split = TILE / 8. * (1. + floor(tear * 2.));
      vec3 a = sheet(t + vec2(split, 0.), dx, dy), b = sheet(t - vec2(split, 0.), dx, dy);
      float la = clamp((dot(a - col, vec3(.33))) * 4., 0., 1.), lb = clamp((dot(b - col, vec3(.33))) * 4., 0., 1.);
      float k = clamp(tear * 1.2 + torn, 0., 1.) * .8;
      col = mix(col, uTearA, la * k); col = mix(col, uTearB, lb * k);
      gGlow = max(la, lb) * k * .6;
    }
    if (torn > .5 && h1(band * 3.1 + tick) > .86) { col = mix(col, mod(grp, 2.) > .5 ? uTearA : uTearB, .75); gGlow = .5; }
  }
  if (kind > 1.5 && kind < 2.5) {
    vec2 cell = floor(vec2(vHdL.x + vHdL.z, vHdL.y) / vec2(PIX * 4., PIX));
    float r = h1(cell.x * 3.1 + cell.y * 7.7 + floor(tick / 2.));
    col = r < .55 ? uCore : r < .8 ? mix(uCore, vec3(1.), .6) : uTearB; gGlow = 1.;
  } else if (kind > 2.5 && kind < 4.5) {
    col = kind < 3.5 ? uTearA : uTearB; gGlow = .8;
  } else if (kind > 4.5) {
    float on = clamp(uFace.x + vState.g * 2., 0., 1.);
    float stripe = step(.5, fract((vHdL.x + vHdL.z) / ${f(C / 2)}));
    col = mix(uVoid * 2., mix(uTearA, uTearB, stripe), .12 + .6 * on); gGlow = .7 * on;
  }
  if (kind < 1.5) {
    // A soft scan line climbs the body now and then.
    float scan = (1. - smoothstep(0., .08, abs(vHdL.y - uEye.y))) * step(.5, fract(vHdL.y / (PIX * 2.)));
    float gl = max(scan * .5, vState.g);
    col = mix(col, uGlowC, gl * .3);
    gGlow = max(gGlow, gl * .45);
    float l = dot(col, vec3(.3, .59, .11));
    col = mix(col, vec3(l) * .75, clamp(uEye.z, 0., 1.));
  }
  diffuseColor.rgb = col;
}`;

const OUTC = /* glsl */`{
  vec3 base = outgoingLight - totalEmissiveRadiance;
  #if NUM_SUN_LIGHTS == 0
    float lum = max(max(base.r, base.g), base.b); base *= 1. / (1. + max(lum - 1., 0.) * .6);
  #endif
  // Fixed face tones keep the blocks readable whichever way the sun falls.
  vec3 n0 = normalize(vN0);
  float tone = 1. + .1 * max(n0.y, 0.) - .22 * max(-n0.y, 0.) - .1 * abs(n0.x) - .06 * max(-n0.z, 0.);
  base *= tone * mix(.86, 1.04, smoothstep(0., ${f(H)}, vHdL.y));
  base = mix(base, diffuseColor.rgb * (1.15 + gGlow * .55), clamp(gGlow, 0., 1.));
  vec3 Vd = normalize(vViewPosition);
  float fr = 1. - max(dot(normal, Vd), 0.);
  base += uGlowC * uFace.z * (.04 + .3 * smoothstep(.6, .95, fr));
  outgoingLight = base + totalEmissiveRadiance + uFlash.rgb * uFlash.a;
}`;

export function makeBody(shiny) {
  const P = PALETTES[shiny ? 'shiny' : 'normal'], col = (h) => ({ value: new THREE.Color(h) }), v4 = () => ({ value: new THREE.Vector4() });
  const data = new Uint8Array(STATE_W * 4), state = new THREE.DataTexture(data, STATE_W, 1, THREE.RGBAFormat);
  state.needsUpdate = true;
  const u = { uAtlas: { value: atlas(shiny) }, uState: { value: state }, uEye: v4(), uFace: v4(), uFlash: v4(),
    uTearA: col(P.tearA), uTearB: col(P.tearB), uCore: col(P.core), uVoid: col(P.void), uGlowC: col(P.glow) };
  const m = toon({ character: true, rim: 0.12, ramp: -0.25, soft: 0.3, shade: P.shade, amb: 1.6, key: 'missingno-body', uniforms: u, vhead: VHEAD, vert: VERT, fhead: FHEAD, frag: FRAG, outc: OUTC });
  return { m, u, data, state };
}

const lines = {};
/** Shared inverted-hull outline. */
export function makeLine(shiny) {
  const key = shiny ? 'shiny' : 'normal';
  if (lines[key]) return lines[key];
  const m = new THREE.MeshBasicMaterial({ color: PALETTES[key].line, side: THREE.BackSide });
  m.customProgramCacheKey = () => 'missingno-line';
  m.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <project_vertex>', `vec4 mvPosition = modelViewMatrix * vec4(transformed, 1.);
float wpx = clamp(max(-mvPosition.z, .1) * .0024, .0015, .016);
float sc = length(objectNormal) / 1.732;
mvPosition.xyz += normalize(mat3(modelViewMatrix) * objectNormal + 1e-6) * wpx * 1.5 * min(1., sc * 3.);
mvPosition.z -= wpx * 2.5;
gl_Position = projectionMatrix * mvPosition;`);
  };
  return (lines[key] = m);
}

/** Two offset hulls in the tear colors, one draw call. */
export function makeFringe(shiny) {
  const P = PALETTES[shiny ? 'shiny' : 'normal'];
  return shader({
    side: THREE.BackSide,
    uniforms: { uA: { value: new THREE.Color(P.tearA) }, uB: { value: new THREE.Color(P.tearB) }, uSplit: { value: new THREE.Vector3() } },
    vertexShader: /* glsl */`
#include <common>
#include <skinning_pars_vertex>
uniform vec3 uSplit; // width, tick, variance between rows
varying float vSide;
void main() {
  #include <skinbase_vertex>
  #include <begin_vertex>
  #include <skinning_vertex>
  vec4 mv = modelViewMatrix * vec4(transformed, 1.);
  float s = length(modelViewMatrix[0].xyz) * length(boneMatX[0].xyz);
  float row = uv.y;
  float r = fract(sin(row * 12.9898 + uSplit.y * 78.233) * 43758.5453);
  float w = uSplit.x * mix(1., .3 + 1.8 * r * r, uSplit.z) * s;
  mv.x += uv.x * w;
  mv.z -= .05 * s + w;
  vSide = uv.x;
  gl_Position = projectionMatrix * mv;
}`,
    fragmentShader: /* glsl */`
uniform vec3 uA, uB; varying float vSide;
void main() {
  gl_FragColor = vec4((vSide < 0. ? uA : uB) * 1.15, 1.);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
}`,
  });
}
