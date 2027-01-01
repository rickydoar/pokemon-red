import * as THREE from 'three';
import { smooth } from '../../../../../../core.js';
import { plantMat, signMat } from '../../../scene/plant/mat.js';

// The plant material indoors: baked lamp light, an industrial floor and a cutaway that lowers
// walls and dissolves machinery standing between the camera and the player.

export const IX = { floor: 22, tile: 23, plate: 24, cap: 25 };

// aA: anchor xz, mode (0 none, 1 wall that lowers, 2 prop that dissolves), reach of the prop.
const HEAD = /* glsl */`
uniform sampler2D uInMap; uniform sampler2D uInL; uniform vec4 uInBox;
uniform vec4 uInFocus; uniform vec4 uInView; // view: xz toward the player, distance, slope
vec4 inMap(vec2 p){ return textureLod(uInMap, (p - uInBox.xy) * uInBox.zw, 0.); }
float inEdge(vec2 p){ return inMap(p).r * 16. - 8.; }
`;
const CUT = /* glsl */`
float inWallCut(vec2 p){
  if (uInFocus.w <= 0.) return 0.;
  vec2 f = uInView.xy, r = p - uInFocus.xz;
  float ahead = dot(r, f), side = abs(dot(r, vec2(-f.y, f.x)));
  float w = 3. + max(-ahead, 0.) * .6;
  float wedge = (1. - smoothstep(-3., 1., ahead - side * .3)) * (1. - smoothstep(w, w + 5., side));
  float occ = 0., reach = clamp(5. / max(uInView.w, .3), 3., 8.);
  for (int i = 1; i <= 4; i++) occ = max(occ, (1. - smoothstep(-1.5, 0., inEdge(p + f * reach * float(i) * .25))) * (1.2 - float(i) * .15));
  occ = clamp(occ, 0., 1.) * (1. - smoothstep(-1., 7., ahead)) * (1. - smoothstep(14., 24., length(r)));
  return clamp(max(wedge, occ), 0., 1.) * uInFocus.w;
}
float inSight(vec2 p, float wide){
  if (uInFocus.w <= 0.) return 0.;
  vec2 f = uInView.xy, r = p - uInFocus.xz;
  float ahead = dot(r, f), side = abs(dot(r, vec2(-f.y, f.x)));
  float w = wide + max(-ahead, 0.) * .3;
  return (1. - smoothstep(-3., -1., ahead)) * (1. - smoothstep(w, w + 2., side)) * uInFocus.w;
}
`;
const VERT = /* glsl */`
vInCut = 0.; vInY = transformed.y;
if (aA.z > 2.5) vInCut = -max(inSight(aA.xy, aA.w), inSight(transformed.xz, 2.5));
else if (aA.z > 1.5) vInCut = -inSight(aA.xy, aA.w);
else if (aA.z > .5) { vInCut = inWallCut(aA.w > .5 ? aA.xy : transformed.xz); if (transformed.y > .5) transformed.y = .5 + (transformed.y - .5) * mix(1., .08, vInCut); }
`;
const PRE = /* glsl */`
if (vInCut < -.01 && vInY > .7) { float k = -vInCut * .7 * smoothstep(.7, 1.3, vInY); if (hdIGN(gl_FragCoord.xy) < k) discard; }
`;
const FRAG = /* glsl */`
if (fx >= 22.) {
  vec2 p = vHdW.xz;
  vec4 mk = inMap(p);
  float e = -(mk.r * 16. - 8.);
  vec3 c = alb * (.86 + nz.r * .26 + (nz2.a - .5) * .14 * near);
  float worn = smoothstep(.3, .6, nz2.g * .6 + nz.r * .5);
  if (fx == 22.) {
    vec2 g = p / 3.; vec2 id = floor(g), f = fract(g), q = min(f, 1. - f) * 3.;
    float h = hdHash(id);
    c *= (.88 + .18 * h) * mix(.6, 1., plAA(min(q.x, q.y), .025));
    #ifdef PL_FINE
    float cr = abs(texture2D(uNoise, p * .07 + h * .37).r - .5) + abs(nz2.r - .5) * .03;
    c *= 1. - (1. - smoothstep(.004, .012, cr)) * step(.5, h) * near * .4;
    #endif
  } else if (fx == 23.) {
    vec2 g = p / 1.5; vec2 id = floor(g), f = fract(g), q = min(f, 1. - f) * 1.5;
    c *= mix(.82, 1.08, mod(id.x + id.y, 2.)) * (.94 + .1 * hdHash(id)) * mix(.7, 1., plAA(min(q.x, q.y), .02));
  } else if (fx == 24.) {
    vec2 g = p / vec2(2., 1.5); g.x += mod(floor(g.y), 2.) * .5; vec2 id = floor(g), f = fract(g), q = min(f, 1. - f) * vec2(2., 1.5);
    vec2 t = fract(vec2(p.x + p.y, p.x - p.y) * 4.) - .5;
    c *= (.85 + .2 * hdHash(id)) * mix(.55, 1., plAA(min(q.x, q.y), .02)) * (1. + .12 * near * step(abs(t.x) + abs(t.y) * 2., .3));
  }
  if (fx < 25.) {
    c *= 1. - .2 * smoothstep(.6, .75, nz.g);
    // painted safety line along the walls and hazard bands around machines
    float line = (1. - plAA(abs(e - .9), .07)) * step(.5, vS.w);
    float hz = (1. - smoothstep(.35, .5, abs(mk.g - .5) * 3.)) * plAA(abs(fract((p.x + p.y) * 1.4) - .5), .25);
    c = mix(c, vec3(.8, .52, .08), max(line, hz) * (.35 + .5 * worn));
    float dd = length(p - uDais.xz) - uDais.w, ang = atan(p.y - uDais.z, p.x - uDais.x);
    c *= 1. - (1. - smoothstep(0., 6., dd + (texture2D(uNoise, vec2(ang * .8, .2)).r - .5) * 6.)) * .55;
    c *= .55 + .45 * smoothstep(-.2, 2., e);
  } else c *= .8;
  diffuseColor.rgb = c;
}
`;
const OUTC = /* glsl */`
if (fx < 13. && fx != 2. && fx != 3. || fx == 18. || fx >= 20.) {
  vec4 L4 = textureLod(uInL, (vHdW.xz + Nw.xz * .8 - uInBox.xy) * uInBox.zw, 0.);
  vec3 L = L4.rgb * L4.rgb * 3.;
  float h = 1. - smoothstep(2., 9., vHdW.y) * .7;
  float fl = mix(1., .15 + .85 * uCharge * (.85 + .15 * sin(uTime * 5. + vHdW.x * .3)), L4.a);
  outgoingLight += (diffuseColor.rgb + .02) * L * h * (fl + uBurst * .6);
  if (fx >= 22.) {
    float dd = length(vHdW.xz - uDais.xz);
    outgoingLight += (diffuseColor.rgb + .03) * vec3(1., .72, .22) * pow(1. - smoothstep(0., 20., dd), 2.) * .7 * min(chg, 1.6);
    float dc = length(vHdW.xz - uCoil.xz);
    outgoingLight += (diffuseColor.rgb + .03) * vec3(.55, .75, 1.) * pow(1. - smoothstep(0., uCoil.w, dc), 2.) * .6 * min(chg, 1.6);
  }
  outgoingLight *= 1. - max(vInCut, 0.) * smoothstep(1., 4., vInY) * .35;
}
`;

export function indoorUniforms(box) {
  return { uInBox: { value: new THREE.Vector4(box.x0, box.z0, 1 / box.w, 1 / box.d) }, uInFocus: { value: new THREE.Vector4() }, uInView: { value: new THREE.Vector4(0, -1, 10, 1) } };
}

const tex = (data, w, h) => {
  const t = new THREE.DataTexture(data, w, h, THREE.RGBAFormat, THREE.UnsignedByteType);
  t.minFilter = t.magFilter = THREE.LinearFilter; t.wrapS = t.wrapT = THREE.ClampToEdgeWrapping; t.needsUpdate = true;
  return t;
};
const q8 = (v) => (v <= 0 ? 0 : v >= 1 ? 255 : (v * 255 + 0.5) | 0);

/** Bakes the edge map and the lamp light. lights: [{ x, z, col, power, r, live }]. */
export function bake(U, box, { edge, band, open }, lights) {
  const S = 2, w = box.w * S, h = box.d * S, m = new Uint8Array(w * h * 4);
  for (let j = 0; j < h; j++) for (let i = 0; i < w; i++) {
    const x = box.x0 + (i + 0.5) / S, z = box.z0 + (j + 0.5) / S, o = (j * w + i) * 4;
    m[o] = q8((edge(x, z) + 8) / 16); m[o + 1] = q8(band(x, z)); m[o + 3] = 255;
  }
  const nx = box.w, nz = box.d, C = new Float32Array(nx * nz * 5), col = new THREE.Color();
  for (const L of lights) {
    col.set(L.col); const r = L.r;
    for (let j = Math.max(0, Math.floor(L.z - r - box.z0)); j <= Math.min(nz - 1, Math.ceil(L.z + r - box.z0)); j++) for (let i = Math.max(0, Math.floor(L.x - r - box.x0)); i <= Math.min(nx - 1, Math.ceil(L.x + r - box.x0)); i++) {
      const x = box.x0 + i + 0.5, z = box.z0 + j + 0.5, dx = x - L.x, dz = z - L.z, d = Math.hypot(dx, dz);
      if (d >= r) continue;
      let vis = 1;
      if (d > 2.5) { let deep = 0; const n = Math.ceil(d / 1.5); for (let k = 1; k < n; k++) { const t = k / n; if (d * (1 - t) < 1.5) break; deep = Math.max(deep, open(L.x + dx * t, L.z + dz * t)); } vis = 1 - smooth(0.5, 2.5, deep); if (vis <= 0) continue; }
      const t = 1 - (d * d) / (r * r), f = t * t * vis * L.power, o = (j * nx + i) * 5;
      C[o] += col.r * f; C[o + 1] += col.g * f; C[o + 2] += col.b * f; C[o + 3] += f; if (L.live) C[o + 4] += f;
    }
  }
  const a = new Uint8Array(nx * nz * 4);
  for (let o = 0; o < nx * nz; o++) { for (let c = 0; c < 3; c++) a[o * 4 + c] = q8(Math.sqrt(C[o * 5 + c] / 3)); a[o * 4 + 3] = q8(C[o * 5 + 3] ? C[o * 5 + 4] / C[o * 5 + 3] : 0); }
  U.uInMap = { value: tex(m, w, h) }; U.uInL = { value: tex(a, nx, nz) };
}

const VHEAD = HEAD + CUT + 'attribute vec4 aA; varying float vInCut; varying float vInY;';
export function indoorMat(U) {
  return plantMat(U, { key: '-in', moss: ' - .3', vhead: VHEAD, vert: VERT, fhead: HEAD + 'varying float vInCut; varying float vInY;', pre: PRE, frag: FRAG, outc: OUTC });
}

/** Signs that lower and dissolve with what carries them. */
export function indoorSignMat(map, U) {
  const m = signMat(map), base = m.onBeforeCompile;
  m.customProgramCacheKey = () => 'hd|lav-plant-sign-in';
  m.onBeforeCompile = (s, r) => {
    base(s, r);
    Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('varying vec3 vHdL;', `varying vec3 vHdL;\n${VHEAD}`).replace('vHdL = position;', `vHdL = position;\n${VERT}`);
    s.fragmentShader = s.fragmentShader.replace('varying vec3 vHdL;', 'varying vec3 vHdL; varying float vInCut; varying float vInY;')
      .replace('#include <color_fragment>', `#include <color_fragment>\n${PRE}\nif (vInCut > .35) discard;`);
  };
  return m;
}
